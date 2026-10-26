"""FastAPI calculator backend."""

import math
import json
import logging
import os
from dataclasses import dataclass
from typing import Literal

import paho.mqtt.client as mqtt
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, field_validator


logger = logging.getLogger(__name__)


@dataclass
class MqttPublisher:
    """Best-effort MQTT publisher that never blocks calculator requests."""

    host: str | None = None
    port: int = 1883
    topic: str = "calculator/events"
    client: mqtt.Client | None = None
    connected: bool = False

    def __post_init__(self) -> None:
        if not self.host:
            return
        self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        try:
            self.client.connect_async(self.host, self.port, keepalive=30)
            self.client.loop_start()
        except (OSError, mqtt.MQTTException) as error:
            logger.warning("MQTT setup failed; continuing without events: %s", error)
            self.client = None

    def _on_connect(self, _client: mqtt.Client, _userdata: object, _flags: object, reason_code: object, _properties: object) -> None:
        self.connected = getattr(reason_code, "is_failure", False) is False
        if not self.connected:
            logger.warning("MQTT broker rejected connection: %s", reason_code)

    def _on_disconnect(self, _client: mqtt.Client, _userdata: object, _disconnect_flags: object, reason_code: object, _properties: object) -> None:
        self.connected = False
        if reason_code:
            logger.warning("MQTT connection closed: %s", reason_code)

    @property
    def configured(self) -> bool:
        return self.host is not None

    def publish(self, event: dict[str, object]) -> None:
        if self.client is None:
            return
        try:
            result = self.client.publish(self.topic, json.dumps(event), qos=1)
            if result.rc != mqtt.MQTT_ERR_SUCCESS:
                logger.warning("MQTT event was not queued: rc=%s", result.rc)
        except mqtt.MQTTException as error:
            logger.warning("MQTT event publish failed: %s", error)

    def close(self) -> None:
        if self.client is not None:
            self.client.loop_stop()
            self.client.disconnect()


def build_mqtt_publisher() -> MqttPublisher:
    host = os.getenv("MQTT_HOST")
    raw_port = os.getenv("MQTT_PORT", "1883")
    try:
        port = int(raw_port)
    except ValueError:
        logger.warning("Invalid MQTT_PORT=%r; using default port 1883", raw_port)
        port = 1883
    topic = os.getenv("MQTT_TOPIC", "calculator/events")
    return MqttPublisher(host=host, port=port, topic=topic)


mqtt_publisher = build_mqtt_publisher()
app = FastAPI(title="Calculator API", version="1.0.0")


class CalculationRequest(BaseModel):
    """Operands and operation for one calculation."""

    operation: Literal["add", "subtract", "multiply", "divide"]
    a: float
    b: float

    @field_validator("a", "b")
    @classmethod
    def operands_must_be_finite(cls, value: float) -> float:
        if not math.isfinite(value):
            raise ValueError("operands must be finite numbers")
        return value


def calculate(operation: str, a: float, b: float) -> float:
    """Apply a supported arithmetic operation."""
    if operation == "add":
        return a + b
    if operation == "subtract":
        return a - b
    if operation == "multiply":
        return a * b
    if operation == "divide":
        if b == 0:
            raise HTTPException(status_code=400, detail="cannot divide by zero")
        return a / b
    raise ValueError(f"unsupported operation: {operation}")


@app.get("/")
def read_root() -> dict[str, str]:
    return {"message": "Calculator API is running"}


@app.get("/healthz")
def health_check() -> dict[str, object]:
    return {"status": "ok", "mqtt": {"configured": mqtt_publisher.configured, "connected": mqtt_publisher.connected}}


@app.get("/readyz")
def readiness_check() -> dict[str, object]:
    return {"status": "ready", "mqtt": {"configured": mqtt_publisher.configured, "connected": mqtt_publisher.connected}}


@app.post("/calculate")
def perform_calculation(request: CalculationRequest) -> dict[str, float | str]:
    result = calculate(request.operation, request.a, request.b)
    mqtt_publisher.publish(
        {
            "event": "calculation.created",
            "operation": request.operation,
            "a": request.a,
            "b": request.b,
            "result": result,
        }
    )
    return {
        "operation": request.operation,
        "a": request.a,
        "b": request.b,
        "result": result,
    }
