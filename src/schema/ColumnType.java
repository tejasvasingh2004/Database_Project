package schema;

public enum ColumnType {
    STRING, BOOLEAN, INT, LONG, FLOAT, DOUBLE;

    public static ColumnType fromString(String type) {
        if (type == null)
            return null;
        try {
            return valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException error) {
            throw new IllegalArgumentException("Unsupported type: " + type);
        }
    }

    public boolean isValid(Object value) {
        // No column can be nullable - all fields are required
        if (value == null)
            return false;

        switch (this) {
            case INT:
            case LONG:
            case FLOAT:
            case DOUBLE:
                return value instanceof Double || value instanceof Long || value instanceof Integer
                        || value instanceof Float;
            case STRING:
                return value instanceof String;
            case BOOLEAN:
                return value instanceof Boolean;
            default:
                return false;
        }
    }
}
