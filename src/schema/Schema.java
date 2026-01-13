package schema;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

public class Schema {
    private final String tableName;
    private final Map<String, Column> columns;

    public Schema(String tableName) {
        this.tableName = tableName;
        // linked hashmap for persisting the insertion order.
        // so that we'll get consistent order everytime.
        this.columns = new LinkedHashMap<>();
    }

    public boolean addColumn(Column col) {
        if (columns.containsKey(col.getName())) {
            return false; // Column already exists
        }
        columns.put(col.getName(), col);
        return true;
    }

    public Column getColumn(String name) {
        return columns.get(name);
    }

    public Collection<String> getColumnNames() {
        return columns.keySet();
    }

    public Collection<Column> getColumns() {
        return columns.values();
    }

    public String getTableName() {
        return tableName;
    }

    public void validate(Map<String, Object> record) {
        for (String col : columns.keySet()) {
            if (!col.equals("id") && !record.containsKey(col)) {
                throw new IllegalArgumentException("Missing column: " + col);
            }
        }

        // check for extra columns
        for (String recordColumn : record.keySet()) {
            if (!columns.containsKey(recordColumn)) {
                throw new IllegalArgumentException("Extra column: " + recordColumn);
            }
        }

        /*
         * Temp comment:
         * record.entrySet => gives both key and value
         */
        for (Map.Entry<String, Object> entry : record.entrySet()) {
            Column col = columns.get(entry.getKey());
            if (col != null && !col.getName().equals("id") && !col.isValid(entry.getValue()))
                throw new IllegalArgumentException("Invalid type for: " + entry.getKey());
        }
    }

    public void validatePartial(Map<String, Object> record) {
        if (record == null)
            return;

        // Only validate fields that are present (for UPDATE operations)
        for (String recordColumn : record.keySet()) {
            if (!columns.containsKey(recordColumn)) {
                throw new IllegalArgumentException("Extra column: " + recordColumn);
            }
            
            Column col = columns.get(recordColumn);
            if (col != null && !col.getName().equals("id") && !col.isValid(record.get(recordColumn))) {
                throw new IllegalArgumentException("Invalid type for: " + recordColumn);
            }
        }
    }
}