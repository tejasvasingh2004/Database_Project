package schema;

public class Column {
    private final String name;
    private final ColumnType type;

    public Column(String name, String colType) {
        this.name = name;
        this.type = ColumnType.fromString(colType);
    }

    public String getName() {
        return name;
    }

    public ColumnType getType() {
        return type;
    }

    public boolean isValid(Object value) {
        return type.isValid(value);
    }
}
