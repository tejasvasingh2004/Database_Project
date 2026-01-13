package storage;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

public class FileStorage {
    private static final String DATA_DIR = "data";
    private static final ObjectMapper MAPPER = new ObjectMapper();

    public static Map<Integer, Map<String, Object>> loadData(String tableName) {
        File file = new File(DATA_DIR, tableName + ".json");
        if (!file.exists())
            return new HashMap<>();
        try {
            return MAPPER.readValue(file, new TypeReference<Map<Integer, Map<String, Object>>>() {
            });
        } catch (IOException e) {
            e.printStackTrace();
            return new HashMap<>();
        }
    }

    public static void saveData(String tableName, Map<Integer, Map<String, Object>> data) {
        try {
            new File(DATA_DIR).mkdirs();
            MAPPER.writerWithDefaultPrettyPrinter()
                    .writeValue(new File(DATA_DIR, tableName + ".json"), data);
        } catch (IOException e) {
            e.printStackTrace();
        }
    }
}
