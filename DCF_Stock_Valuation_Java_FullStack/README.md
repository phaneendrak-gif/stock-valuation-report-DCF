# Stock Valuation Report · DCF

A local full-stack application for estimating a company's equity value from five years of projected free cash flow to the firm (FCFF). React sends inputs to a Spring Boot REST API. Java calculates every result, and Spring JDBC stores saved assumptions in H2 or MySQL.

![Example dashboard](screenshots/dashboard.png)

## Run locally

Install a JDK 21, Maven 3.9+, and Node.js 22.12+ with npm. Extract the ZIP and open the project folder in VS Code. Internet access is needed for the first dependency installation.

Open a terminal in the project root and start the backend.

```sh
cd backend
mvn test
mvn spring-boot:run
```

Leave it running. Open a second terminal in the project root and start the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://127.0.0.1:5173). Vite forwards /api requests to http://127.0.0.1:8080. No API key or database installation is needed for the default demo.

1. The fictional Meridian Motors example should show **10.90% WACC**, **₹268.42 per share** and **+14.22%** relative to ₹235.
2. Change the assumptions and click **Calculate valuation**. Use ₹ crore for cash flow, debt and cash, crore for diluted shares, and rupees per share for market price. Enter 9 for 9%.
3. Inspect **Sensitivity** and **Breakdown**. Save a report to reopen its inputs from the 30 most recent saves. Reopening recalculates the report using the current model.
4. Export CSV for the inputs, annual forecast, valuation and sensitivity grid. CSV upside is in percentage points.

![Sensitivity table](screenshots/sensitivity.png)

## Model

Rates below are decimals after conversion from the percentage inputs. Debt weight is the target market-value share of debt in debt plus equity. Use a pre-tax debt cost.

- WACC = (1 − debt weight) × cost of equity + debt weight × cost of debt × (1 − tax rate)
- FCFF in year t = base FCFF × (1 + growth)^t for years 1 through 5
- Present value of each year = FCFF in year t / (1 + WACC)^t
- Terminal value at year 5 = year 5 FCFF × (1 + terminal growth) / (WACC − terminal growth)
- Enterprise value = sum of discounted FCFF + terminal value / (1 + WACC)^5
- Equity value = enterprise value + excess cash − debt
- Value per share = equity value / diluted shares
- Percentage difference = (value per share / market price − 1) × 100

The model uses year-end discounting, constant growth during the forecast and perpetual growth thereafter. It requires positive base FCFF, shares, market price and WACC. WACC must exceed terminal growth by at least 0.01 percentage points. The grid varies WACC by 1 percentage point per row and terminal growth by 0.5 per column. Invalid scenarios are blanked with a dash.

All financial data is entered manually. The example is fictional. The simplified equity bridge omits preferred claims, minority interests and other adjustments. Negative equity is shown as a raw model result. Small discount spreads can produce extreme values. This educational project does not provide investment recommendations.

## Database

H2 saves to backend/data when launched from backend. To use MySQL 8, create a database with an account that has permission to create tables, insert and select rows.

```sql
CREATE DATABASE IF NOT EXISTS dcf;
```

Stop the default backend. In PowerShell, from backend, set the credentials for your local account and activate the profile.

```powershell
$env:DB_USER = "your_user"
$env:DB_PASSWORD = "your_password"
mvn spring-boot:run "-Dspring-boot.run.profiles=mysql"
```

DB_URL defaults to jdbc:mysql://localhost:3306/dcf. The schema initializes at startup. Keep credentials outside source control. This single-user app binds to loopback and has no authentication.

## REST API

| Method | Path | Response |
| --- | --- | --- |
| POST | /api/calculate | Calculated report without saving |
| POST | /api/reports | Saves the same input format and returns the report |
| GET | /api/reports | Latest 30 saved input sets, newest first |

Both POST endpoints accept application/json. Invalid assumptions return HTTP 400.

```json
{"company":"Meridian Motors","fcf":840,"growth":9,"terminal":3,"equityCost":13,"debtCost":8,"tax":25,"debtWeight":30,"cash":950,"debt":2100,"shares":48,"price":235}
```

## Build and troubleshooting

- Run `mvn clean package` from backend and `java -jar target/valuation-1.0.0.jar` to run the packaged server.
- Run `npm run build` followed by `npm run preview` from frontend to preview the production build with the API proxy. Open the URL printed by Vite.
- If results fail to load, check [the reports endpoint](http://127.0.0.1:8080/api/reports). A fresh database returns an empty JSON array. Check that ports 8080 and 5173 are available.
- If Maven reports an invalid target release, check that `mvn -v` uses JDK 21.
- See [the data checklist](docs/data_source_checklist.md) and [the thesis template](docs/investment_thesis_template.md) before replacing the sample inputs.
