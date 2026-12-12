# Mini Database

A small database engine written from scratch in Java, with a REST API and a browser console on top.

## What it does

- **Typed tables.** Columns can be `STRING`, `BOOLEAN`, `INT`, `LONG`, `FLOAT` or `DOUBLE`. Every column is required, and a record that does not match its table's schema is rejected. Each record gets an auto-numbered `id`.
- **B+ tree index.** Records are stored in a B+ tree (order 50), keyed by `id`.
- **Storage on disk.** Table schemas are saved in `schema.json` and rows in `data/<table>.json`, so tables survive a restart.
- **Transactions.** Send a list of insert, update and delete operations. If any of them fails, the table rolls back to a snapshot taken before the first one, so nothing is half-applied.
- **REST API and console.** A Spring Boot server exposes the database over HTTP. The browser console in `ui/` creates tables, runs queries and shows the Java code for each query.

## Run it

You need Java 17 and Maven.

```bash
./run.sh            # same as: mvn spring-boot:run
```

The API starts on `http://localhost:8080/api`. Open `ui/index.html` in a browser to use the console.

## Example

```bash
# create a table
curl -X POST localhost:8080/api/tables -H "Content-Type: application/json" \
  -d '{"name":"students","columns":[{"name":"name","type":"string"},{"name":"age","type":"int"}]}'

# insert a record
curl -X POST localhost:8080/api/tables/students/records -H "Content-Type: application/json" \
  -d '{"name":"Ravi","age":23}'

# find records whose fields match
curl -X POST localhost:8080/api/tables/students/query -H "Content-Type: application/json" \
  -d '{"name":"Ravi"}'
# -> [{"name":"Ravi","age":23,"id":1}]

# a transaction: the second insert is missing "age", so neither insert is kept
curl -X POST localhost:8080/api/tables/students/transaction -H "Content-Type: application/json" \
  -d '{"operations":[{"type":"insert","data":{"name":"Meena","age":22}},{"type":"insert","data":{"name":"X"}}]}'
```

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Server status |
| GET | `/api/tables` | List tables with their columns |
| POST | `/api/tables` | Create a table |
| DELETE | `/api/tables/{table}` | Drop a table |
| GET | `/api/tables/{table}/records` | All records |
| POST | `/api/tables/{table}/records` | Insert a record |
| PUT | `/api/tables/{table}/records/{id}` | Update a record |
| DELETE | `/api/tables/{table}/records/{id}` | Delete a record |
| POST | `/api/tables/{table}/query` | Records whose fields equal every field in the body |
| POST | `/api/tables/{table}/exists` | Whether any record matches |
| POST | `/api/tables/{table}/transaction` | Run several operations atomically |

## Code layout

```
src/engine/    Database and the B+ tree
src/schema/    column types, table schemas, schema.json
src/storage/   tables, transactions, JSON file storage
src/server/    Spring Boot app and REST controller
ui/            browser console (HTML + JavaScript)
```

## Limitations

- Only `id` is indexed. A query on any other field scans every record.
- Every change rewrites that table's whole JSON file.
- Queries match on equality only (no ranges, sorting or joins).
