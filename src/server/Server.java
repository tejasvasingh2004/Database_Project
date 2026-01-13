package server;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.web.bind.annotation.*;
import java.util.*;
import engine.Database;
import storage.Table;

@SpringBootApplication
public class Server {
    public static void main(String[] args) {
        SpringApplication.run(Server.class, args);
    }
}

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
class DatabaseController {
    private final Database database = new Database();

    // Table Management
    @GetMapping("/tables")
    public List<Map<String, Object>> getAllTables() {
        List<Map<String, Object>> tables = new ArrayList<>();
        for (String tableName : database.getTableNames()) {
            Table table = database.table(tableName);
            Map<String, Object> tableInfo = new HashMap<>();
            tableInfo.put("name", tableName);

            // Add columns information
            List<Map<String, String>> columns = new ArrayList<>();
            for (String colName : table.getSchema().getColumnNames()) {
                Map<String, String> col = new HashMap<>();
                col.put("name", colName);
                col.put("type", table.getSchema().getColumn(colName).getType().toString().toUpperCase());
                columns.add(col);
            }
            tableInfo.put("columns", columns);

            tables.add(tableInfo);
        }
        return tables;
    }

    @PostMapping("/tables")
    public Map<String, String> createTable(@RequestBody Map<String, Object> request) {
        try {
            String name = (String) request.get("name");
            @SuppressWarnings("unchecked")
            // list of columns map, each map have: { "name": "column_name", "type": "int" }
            List<Map<String, String>> columns = (List<Map<String, String>>) request.get("columns");

            Map<String, String> columnMap = new HashMap<>();
            for (Map<String, String> col : columns) {
                columnMap.put(col.get("name"), col.get("type"));
            }

            database.createTable(name, columnMap);

            Map<String, String> response = new HashMap<>();
            response.put("message", "Table created successfully");
            return response;
        } catch (Exception e) {
            System.err.println("CREATE TABLE ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage());
        }
    }

    @DeleteMapping("/tables/{tableName}")
    public Map<String, String> deleteTable(@PathVariable String tableName) {
        try {
            database.dropTable(tableName);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Table deleted successfully");
            return response;
        } catch (Exception e) {
            System.err.println("DELETE TABLE ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    // Record Management
    @GetMapping("/tables/{tableName}/records")
    public List<Map<String, Object>> getAllRecords(@PathVariable String tableName) {
        try {
            Table table = database.table(tableName);
            return table.findMany(null);
        } catch (Exception e) {
            System.err.println("GET RECORDS ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @PostMapping("/tables/{tableName}/records")
    public Map<String, String> insertRecord(@PathVariable String tableName, @RequestBody Map<String, Object> record) {
        try {
            Table table = database.table(tableName);
            table.insert(record);

            Map<String, String> response = new HashMap<>();
            response.put("message", "Record inserted successfully");
            return response;
        } catch (Exception e) {
            System.err.println("INSERT ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @PutMapping("/tables/{tableName}/records/{recordId}")
    public Map<String, String> updateRecord(@PathVariable String tableName, @PathVariable int recordId,
            @RequestBody Map<String, Object> record) {
        try {
            Table table = database.table(tableName);
            table.update(recordId, record);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Record updated successfully");
            return response;
        } catch (Exception e) {
            System.err.println("UPDATE ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @DeleteMapping("/tables/{tableName}/records/{recordId}")
    public Map<String, String> deleteRecord(@PathVariable String tableName, @PathVariable int recordId) {
        try {
            Table table = database.table(tableName);
            table.delete(recordId);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Record deleted successfully");
            return response;
        } catch (Exception e) {
            System.err.println("DELETE ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @PostMapping("/tables/{tableName}/query")
    public List<Map<String, Object>> queryRecords(@PathVariable String tableName,
            @RequestBody Map<String, Object> conditions) {
        try {
            Table table = database.table(tableName);
            return table.findMany(conditions);
        } catch (Exception e) {
            System.err.println("QUERY ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @PostMapping("/tables/{tableName}/exists")
    public Map<String, Object> checkRecordExists(@PathVariable String tableName,
            @RequestBody Map<String, Object> conditions) {
        try {
            Table table = database.table(tableName);
            boolean exists = table.exists(conditions);
            Map<String, Object> response = new HashMap<>();
            response.put("exists", exists);
            return response;
        } catch (Exception e) {
            System.err.println("EXISTS ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    // Transaction endpoints
    @PostMapping("/tables/{tableName}/transaction")
    public Map<String, Object> executeTransaction(@PathVariable String tableName,
            @RequestBody Map<String, Object> request) {
        try {
            Table table = database.table(tableName);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> operations = (List<Map<String, Object>>) request.get("operations");

            // body: { "operations": [{"type": "insert", data: Object, recordId: String }] }

            // Execute transaction
            table.transaction(() -> {
                for (Map<String, Object> operation : operations) {
                    String type = (String) operation.get("type");
                    @SuppressWarnings("unchecked")
                    Map<String, Object> data = (Map<String, Object>) operation.get("data");
                    Integer recordId = (Integer) operation.get("recordId");

                    switch (type.toLowerCase()) {
                        case "insert":
                            table.insert(data);
                            break;
                        case "update":
                            table.update(recordId, data);
                            break;
                        case "delete":
                            table.delete(recordId);
                            break;
                        default:
                            throw new IllegalArgumentException("Unknown operation type: " + type);
                    }
                }
            });

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Transaction executed successfully");
            response.put("operationsCount", operations.size());
            return response;
        } catch (Exception e) {
            System.err.println("TRANSACTION ERROR: " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "Database server is running");
        return response;
    }
}