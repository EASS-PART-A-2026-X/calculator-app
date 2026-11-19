# Eval results

- Date: 2026-11-19
- Model: `offline-rules`
- Python: 3.14.2
- Cases: 28
- **Accuracy: 26/28 = 92.9%**
- Latency: median 7.99 ms, max 30.28 ms (includes the tool call)

## By category

| Category | Passed | Total |
| --- | --- | --- |
| basic | 8 | 8 |
| percent | 2 | 2 |
| symbols | 5 | 5 |
| tricky | 7 | 7 |
| hard | 0 | 2 |
| invalid | 4 | 4 |

## Per case

| # | Category | Text | Expected | Got | Result | ms |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | basic | add 2 and 3 | add 2 3 | add 2 3 | PASS | 30.28 |
| 2 | basic | what is 7 plus 5 | add 7 5 | add 7 5 | PASS | 8.74 |
| 3 | basic | 10 minus 4 | subtract 10 4 | subtract 10 4 | PASS | 8.44 |
| 4 | basic | subtract 3 from 10 | subtract 10 3 | subtract 10 3 | PASS | 8.18 |
| 5 | basic | 6 times 7 | multiply 6 7 | multiply 6 7 | PASS | 7.99 |
| 6 | basic | multiply 2.5 by 4 | multiply 2.5 4 | multiply 2.5 4 | PASS | 8.18 |
| 7 | basic | divide 144 by 12 | divide 144 12 | divide 144 12 | PASS | 7.68 |
| 8 | basic | 100 divided by 8 | divide 100 8 | divide 100 8 | PASS | 8.31 |
| 9 | percent | what is 15% of 80 | multiply 0.15 80 | multiply 0.15 80 | PASS | 8.01 |
| 10 | percent | What is 20 percent of 50? | multiply 0.2 50 | multiply 0.2 50 | PASS | 8.05 |
| 11 | symbols | 12 * 3 | multiply 12 3 | multiply 12 3 | PASS | 7.77 |
| 12 | symbols | 9 / 3 | divide 9 3 | divide 9 3 | PASS | 7.83 |
| 13 | symbols | 5-3 | subtract 5 3 | subtract 5 3 | PASS | 7.66 |
| 14 | symbols | 2.5 + 0.5 | add 2.5 0.5 | add 2.5 0.5 | PASS | 8.07 |
| 15 | symbols | 7 x 8 | multiply 7 8 | multiply 7 8 | PASS | 7.83 |
| 16 | tricky | -5 plus 3 | add -5 3 | add -5 3 | PASS | 7.91 |
| 17 | tricky | add 1,000 and 2,500 | add 1000 2500 | add 1000 2500 | PASS | 7.86 |
| 18 | tricky | subtract 2 from -8 | subtract -8 2 | subtract -8 2 | PASS | 7.72 |
| 19 | tricky | divide 1 by 4 | divide 1 4 | divide 1 4 | PASS | 8.57 |
| 20 | tricky | 10 less 3 | subtract 10 3 | subtract 10 3 | PASS | 8.12 |
| 21 | tricky | sum of 4 and 9 | add 4 9 | add 4 9 | PASS | 9.22 |
| 22 | tricky | how much is 3 multiplied by 5 | multiply 3 5 | multiply 3 5 | PASS | 9.50 |
| 23 | hard | half of 10 | multiply 0.5 10 | refused (Unparseable) | FAIL | 4.21 |
| 24 | hard | what is fifteen plus five | add 15 5 | refused (Unparseable) | FAIL | 3.91 |
| 25 | invalid | hello there | refused | refused (Unparseable) | PASS | 3.88 |
| 26 | invalid | divide 5 by 0 | refused | refused (Unparseable) | PASS | 4.54 |
| 27 | invalid | add 5 | refused | refused (Unparseable) | PASS | 4.33 |
| 28 | invalid | 5 + 3 - 2 | refused | refused (Unparseable) | PASS | 3.99 |

## Known failures

- #23 "half of 10": expected multiply 0.5 10, got refused (Unparseable)
- #24 "what is fifteen plus five": expected add 15 5, got refused (Unparseable)
