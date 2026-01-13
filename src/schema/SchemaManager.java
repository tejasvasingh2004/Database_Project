package schema;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.google.gson.JsonSyntaxException;

public class SchemaManager {
    final Map<String, Schema> schemas = new HashMap<>();
    private static volatile SchemaManager instance;

    private SchemaManager() {
    }

    public static SchemaManager getInstance() {
        if (instance == null) {
            synchronized (SchemaManager.class) {
                if (instance == null) {
                    instance = new SchemaManager();
                    try {
                        instance.loadSchemas();
                    } catch (IOException e) {
                        throw new RuntimeException("Failed to load schemas", e);
                    }
                }
            }
        }
        return instance;
    }

    public void loadSchemas() throws IOException {
        Path path = Paths.get("schema.json");

        if (!Files.exists(path)) {
            return;
        }

        String content = (Files.readString(path));
        JsonElement json = deserializeJson(content);

        if (json == null) {
            throw new RuntimeException("Schema.json is corrupted.");
        }

        JsonObject jsonContent = json.getAsJsonObject();

        for (String tableName : jsonContent.keySet()) {
            JsonObject tableData = jsonContent.getAsJsonObject(tableName);
            insertInMemorySchema(tableName, tableData);
        }
    }

    public void removeSchema(String tableName) {
        schemas.remove(tableName);
        removeSchemaFromFile(tableName);
    }

    public Schema insertSchema(String tableName, JsonObject record) {
        // Always ensure ID column exists
        if (!record.has("id")) {
            record.addProperty("id", "int");
        }

        // Update or insert schema
        persistSchema(tableName, record);
        insertInMemorySchema(tableName, record);
        return getSchema(tableName);
    }

    public Schema insertSchema(String tableName, Map<String, String> record) {
        if (this.getSchema(tableName) != null)
            throw new IllegalArgumentException("Schema already exists");

        JsonObject obj = new JsonObject();
        for (Map.Entry<String, String> e : record.entrySet()) {
            obj.addProperty(e.getKey(), e.getValue());
        }
        return insertSchema(tableName, obj);
    }

    public Schema getSchema(String tableName) {
        return schemas.get(tableName);
    }

    public Collection<String> getTableNames() {
        return schemas.keySet();
    }

    public boolean fileExists() {
        return Files.exists(Paths.get("schema.json"));
    }

    private void insertInMemorySchema(String tableName, JsonObject columns) {
        Schema schema = new Schema(tableName);

        for (Map.Entry<String, JsonElement> entry : columns.entrySet()) {
            String colName = entry.getKey();
            String typeValue = entry.getValue().getAsString();

            schema.addColumn(new Column(colName, typeValue.toLowerCase()));
        }

        schemas.put(tableName, schema);
    }

    private JsonElement deserializeJson(String jsonString) {
        try {
            return JsonParser.parseString(jsonString);
        } catch (JsonSyntaxException e) {
            return null;
        }
    }

    private void removeSchemaFromFile(String tableName) {
        try {
            Path path = Paths.get("schema.json");

            if (!Files.exists(path)) {
                return;
            }

            String content = Files.readString(path);
            JsonElement parsed = deserializeJson(content);

            if (parsed == null || !parsed.isJsonObject()) {
                return;
            }

            JsonObject root = parsed.getAsJsonObject();
            root.remove(tableName); // Remove the key from JSON

            Files.writeString(path, root.toString());
        } catch (IOException e) {
            throw new RuntimeException("Failed to remove schema from file", e);
        }
    }

    private void persistSchema(String tableName, JsonObject columnsJson) {
        try {
            Path path = Paths.get("schema.json");
            JsonObject root;

            if (Files.exists(path)) {
                String content = Files.readString(path);
                JsonElement parsed = deserializeJson(content);
                root = (parsed != null && parsed.isJsonObject()) ? parsed.getAsJsonObject() : new JsonObject();
            } else {
                root = new JsonObject();
            }

            root.add(tableName, columnsJson);
            Files.writeString(path, root.toString());
        } catch (IOException e) {
            throw new RuntimeException("Failed to persist schema", e);
        }
    }

}