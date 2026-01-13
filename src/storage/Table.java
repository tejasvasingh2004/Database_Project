package storage;

import schema.Schema;
import engine.BPlusTree;

import java.util.Map;
import java.util.List;
import java.util.ArrayList;
import java.util.Stack;
import java.util.HashMap;

public class Table {
    private final Schema schema;
    private final BPlusTree index;

    private final Stack<Map<String, Object>> transactionStack = new Stack<>();

    public Table(Schema schema) {
        this.schema = schema;
        this.index = new BPlusTree(schema.getTableName());
        loadData();
    }

    private void loadData() {
        Map<Integer, Map<String, Object>> data = FileStorage.loadData(schema.getTableName());
        for (Map.Entry<Integer, Map<String, Object>> entry : data.entrySet()) {
            index.insert(entry.getKey(), entry.getValue());
        }
    }

    private void saveData() {
        Map<Integer, Map<String, Object>> data = new HashMap<>();
        for (int i = 1; i <= index.size(); i++) {
            Map<String, Object> record = index.get(i);
            if (record != null) {
                data.put(i, record);
            }
        }
        FileStorage.saveData(schema.getTableName(), data);
    }

    public void insert(Map<String, Object> record) {
        int id = index.size() + 1;
        Map<String, Object> recordWithId = new HashMap<>(record);
        recordWithId.put("id", id);

        schema.validate(recordWithId);
        index.insert(id, recordWithId);
        saveData();
    }

    public Map<String, Object> find(int id) {
        return index.get(id);
    }

    public void update(int id, Map<String, Object> record) {
        Map<String, Object> existingRecord = find(id);
        if (existingRecord == null) {
            throw new IllegalArgumentException("Record with ID " + id + " not found");
        }

        // Merge new values with existing record
        Map<String, Object> mergedRecord = new HashMap<>(existingRecord);
        mergedRecord.putAll(record);

        schema.validatePartial(record);

        index.update(id, mergedRecord);
        saveData();
    }

    public void delete(int id) {
        Map<String, Object> existingRecord = find(id);
        if (existingRecord == null) {
            throw new IllegalArgumentException("Record with ID " + id + " not found");
        }

        index.delete(id);
        saveData();
    }

    public int size() {
        return index.size();
    }

    public String getTableName() {
        return schema.getTableName();
    }

    public Schema getSchema() {
        return schema;
    }

    public void transaction(Runnable action) {
        // Save current state as a snapshot
        Map<String, Object> snapshot = new HashMap<>();
        for (int i = 1; i <= size(); i++) {
            Map<String, Object> record = index.get(i);
            if (record != null) {
                snapshot.put(String.valueOf(i), new HashMap<>(record));
            }
        }

        transactionStack.push(snapshot);

        try {
            action.run();
            saveData(); // Save after successful transaction
            // Remove snapshot
            transactionStack.pop();
        } catch (Exception e) {
            // Rollback - restore from snapshot
            Map<String, Object> rollbackSnapshot = transactionStack.pop();

            // Clear ALL current data by deleting all existing records
            // We need to get all current keys first, then delete them
            List<Integer> keysToDelete = new ArrayList<>();
            for (int i = 1; i <= size(); i++) {
                if (index.get(i) != null) {
                    keysToDelete.add(i);
                }
            }

            // Delete all current records
            for (Integer key : keysToDelete) {
                index.delete(key);
            }

            // Restore from snapshot
            for (Map.Entry<String, Object> entry : rollbackSnapshot.entrySet()) {
                int id = Integer.parseInt(entry.getKey());
                @SuppressWarnings("unchecked")
                Map<String, Object> record = (Map<String, Object>) entry.getValue();
                index.insert(id, record);
            }

            // Save the rolled back state
            saveData();

            throw new RuntimeException("Transaction failed, rolled back", e);
        }
    }

    public Map<String, Object> find(Map<String, Object> conditions) {
        for (Map<String, Object> record : index.getAllRecords()) {
            if (matchesConditions(record, conditions)) {
                return record;
            }
        }
        return null;
    }

    public List<Map<String, Object>> findMany(Map<String, Object> conditions) {
        List<Map<String, Object>> results = new ArrayList<>();

        for (Map<String, Object> record : index.getAllRecords()) {
            if (matchesConditions(record, conditions)) {
                results.add(record);
            }
        }

        return results;
    }

    public boolean exists(Map<String, Object> conditions) {
        return find(conditions) != null;
    }

    public int count() {
        return size();
    }

    public int count(Map<String, Object> conditions) {
        return findMany(conditions).size();
    }

    private boolean matchesConditions(Map<String, Object> record, Map<String, Object> conditions) {
        if (conditions == null || conditions.isEmpty()) {
            return true; // No conditions means match all
        }

        for (Map.Entry<String, Object> condition : conditions.entrySet()) {
            String fieldName = condition.getKey();
            Object expectedValue = condition.getValue();

            if (!record.containsKey(fieldName)) {
                return false;
            }

            Object actualValue = record.get(fieldName);
            if (expectedValue == null ? actualValue != null : !expectedValue.equals(actualValue)) {
                return false;
            }
        }

        return true; // All conditions matched
    }
}