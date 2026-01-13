package engine;

import java.util.Map;
import java.util.Collection;
import java.util.HashMap;
import schema.Schema;
import schema.SchemaManager;
import storage.Table;

public class Database {
    private final Map<String, Table> tables = new HashMap<>();

    public Database() {
        try {
            if (!SchemaManager.getInstance().fileExists()) {
                return;
            }

            SchemaManager.getInstance().getTableNames().forEach(tableName -> {
                tables.put(tableName, new Table(SchemaManager.getInstance().getSchema(tableName)));
            });
        } catch (Exception e) {
            throw new RuntimeException("Failed to load tables", e);
        }
    }

    // Table Management
    public void createTable(String tableName, Map<String, String> columns) {
        if (tables.containsKey(tableName)) {
            throw new IllegalArgumentException("Table already exists: " + tableName);
        }
        Schema schema = SchemaManager.getInstance().insertSchema(tableName, columns);
        if (schema == null) {
            throw new IllegalArgumentException("Failed to create table, invalid schema");
        }
        tables.put(tableName, new Table(schema));
    }

    public void dropTable(String tableName) {
        validateTableExists(tableName);
        tables.remove(tableName);
        SchemaManager.getInstance().removeSchema(tableName);
    }

    public boolean tableExists(String tableName) {
        return tables.containsKey(tableName);
    }

    public Collection<String> getTableNames() {
        return tables.keySet();
    }

    public Table table(String tableName) {
        validateTableExists(tableName);
        return tables.get(tableName);
    }

    private void validateTableExists(String tableName) {
        if (!tables.containsKey(tableName)) {
            throw new IllegalArgumentException("Table does not exist: " + tableName);
        }
    }
}