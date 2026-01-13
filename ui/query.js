// Query Interface Functions
function toggleQueryInterface() {
    const queryInterface = document.getElementById('queryInterface');
    const dataView = document.getElementById('dataView');
    const isHidden = queryInterface.classList.contains('hidden');
    
    if (isHidden) {
        queryInterface.classList.remove('hidden');
        dataView.classList.add('hidden'); // Hide data table when query interface is open
        updateQueryTemplate(); // Initialize with current template
    } else {
        queryInterface.classList.add('hidden');
        dataView.classList.remove('hidden'); // Show data table when query interface is closed
    }
}

function updateQueryTemplate() {
    const template = document.getElementById('queryTemplate').value;
    const javaCodeDisplay = document.getElementById('javaCodeDisplay');
    const parametersContainer = document.getElementById('parametersContainer');
    
    // Clear previous results
    document.getElementById('queryResults').classList.add('hidden');
    
    // Generate Java code based on template
    const javaCode = generateJavaCode(template);
    javaCodeDisplay.textContent = javaCode;
    
    // Generate parameter inputs
    const parameters = getParametersForTemplate(template);
    parametersContainer.innerHTML = generateParameterInputs(parameters);
    
    // Setup parameter dependencies
    setupParameterDependencies();
    
    // Setup parameter change listeners
    setupParameterChangeListeners();
    
    lucide.createIcons();
}

function generateJavaCode(template) {
    const tableName = currentTable || 'your_table';
    const columns = currentSchema?.columns || [
        { name: 'id', type: 'INT' },
        { name: 'name', type: 'STRING' },
        { name: 'email', type: 'STRING' }
    ];
    
    const columnNames = columns.map(c => c.name).join(', ');
    const columnTypes = columns.map(c => `${c.type} ${c.name}`).join(',\n        ');
    
    switch (template) {
        case 'select':
            return `// Get all records from ${tableName}
Table table = database.table("${tableName}");
List<Map<String, Object>> records = table.findMany();

// Print results
for (Map<String, Object> record : records) {
    System.out.println(record);
}`;

        case 'selectWhere':
            return `// Find records with filter
Table table = database.table("${tableName}");
Map<String, Object> conditions = new HashMap<>();
conditions.put(columnName, value);
List<Map<String, Object>> records = table.findMany(conditions);

// Print results
for (Map<String, Object> record : records) {
    System.out.println(record);
}`;

        case 'insert':
            return `// Insert new record into ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> record = new HashMap<>();
${columns.map(c => `record.put("${c.name}", ${c.name});`).join('\n')}
table.insert(record);`;

        case 'update':
            return `// Update record in ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> updatedRecord = new HashMap<>();
${columns.map(c => `updatedRecord.put("${c.name}", ${c.name});`).join('\n')}
table.update(recordId, updatedRecord);`;

        case 'delete':
            return `// Delete record from ${tableName}
Table table = database.table("${tableName}");
table.delete(recordId);`;

        case 'exists':
            return `// Check if record exists in ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> conditions = new HashMap<>();
conditions.put("column", "value");
boolean exists = table.exists(conditions);
System.out.println("Record exists: " + exists);`;

        default:
            return '// Select a query template to see the Java code';
    }
}

function getParametersForTemplate(template) {
    const columns = currentSchema?.columns || [];
    
    switch (template) {
        case 'select':
            return [];
        case 'selectWhere':
            return columns.filter(col => col.name !== 'id').map(col => ({
                name: col.name,
                label: col.name,
                type: col.type === 'BOOLEAN' ? 'select' : ['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(col.type) ? 'number' : 'text',
                options: col.type === 'BOOLEAN' ? ['true', 'false'] : undefined,
                optional: true
            }));
        case 'insert':
            return columns.filter(col => col.name !== 'id').map(col => ({
                name: col.name,
                label: col.name,
                type: col.type === 'BOOLEAN' ? 'checkbox' : ['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(col.type) ? 'number' : 'text'
            }));
        case 'update':
            return [
                { name: 'recordId', label: 'Record ID to update', type: 'number' },
                ...columns.filter(col => col.name !== 'id').map(col => ({
                    name: col.name,
                    label: col.name,
                    type: col.type === 'BOOLEAN' ? 'checkbox' : ['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(col.type) ? 'number' : 'text',
                    optional: true
                }))
            ];
        case 'delete':
            return [
                { name: 'recordId', label: 'Record ID to delete', type: 'number' }
            ];
        case 'exists':
            return [
                { name: 'columnName', label: 'Column to check', type: 'select', options: columns.filter(c => c.type !== 'BOOLEAN').map(c => c.name), optional: true },
                { name: 'checkValue', label: 'Value to check', type: 'text', optional: true }
            ];
        default:
            return [];
    }
}

function generateParameterInputs(parameters) {
    if (parameters.length === 0) {
        return '<p class="text-sm text-gray-500">No parameters required for this query.</p>';
    }
    
    return parameters.map(param => {
        const inputId = `param_${param.name}`;
        const dependsOn = param.dependsOn ? `data-depends-on="${param.dependsOn}"` : '';
        const hiddenClass = param.dependsOn ? 'hidden' : '';
        const defaultValue = getDefaultValue(param);
        
        if (param.type === 'select') {
            const optionalText = param.optional ? ' (optional)' : '';
            return `
                <div class="param-input ${hiddenClass}" ${dependsOn}>
                    <label class="block text-sm font-medium text-gray-700 mb-1">${param.label}${optionalText}</label>
                    <select id="${inputId}" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                        <option value="">Select ${param.label}</option>
                        ${param.options.map(opt => `<option value="${opt}" ${opt === defaultValue ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                </div>
            `;
        } else if (param.type === 'checkbox') {
            return `
                <div class="param-input ${hiddenClass}" ${dependsOn}>
                    <label class="flex items-center cursor-pointer">
                        <input type="checkbox" id="${inputId}" ${defaultValue ? 'checked' : ''} class="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
                        <span class="ml-2 text-sm text-gray-700">${param.label}</span>
                    </label>
                </div>
            `;
        } else {
            const inputType = param.type === 'number' ? 'number' : 'text';
            const step = param.type === 'number' ? 'step="any"' : '';
            const placeholder = param.type === 'number' ? 'Enter number' : `Enter ${param.label}`;
            const optionalText = param.optional ? ' (optional)' : '';
            
            return `
                <div class="param-input ${hiddenClass}" ${dependsOn}>
                    <label class="block text-sm font-medium text-gray-700 mb-1">${param.label}${optionalText}</label>
                    <input type="${inputType}" id="${inputId}" ${step} value="${defaultValue}" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" placeholder="${placeholder}">
                </div>
            `;
        }
    }).join('');
}

function getDefaultValue(param) {
    switch (param.name) {
        case 'filterCount':
            return '1';
        case 'columnName':
        case 'columnName1':
            return currentSchema?.columns?.[0]?.name || 'id';
        case 'filterValue':
        case 'filterValue1':
            return 'example';
        case 'recordId':
            return '1';
        case 'useFilter':
            return false;
        default:
            if (param.name.startsWith('columnName')) {
                return currentSchema?.columns?.[0]?.name || 'id';
            } else if (param.name.startsWith('filterValue')) {
                return 'example';
            } else if (param.type === 'number') {
                return '1';
            } else if (param.type === 'checkbox') {
                return false;
            } else {
                return '';
            }
    }
}

async function executeQuery() {
    if (!currentTable) {
        showMessage('Please select a table first', 'error');
        return;
    }
    
    const template = document.getElementById('queryTemplate').value;
    const runBtn = document.getElementById('runQueryBtn');
    const resultsDiv = document.getElementById('queryResults');
    const resultsContent = document.getElementById('queryResultsContent');
    
    // Show loading state
    runBtn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Executing...';
    runBtn.disabled = true;
    
    try {
        let result;
        
        switch (template) {
            case 'select':
                result = await executeSelectQuery();
                break;
            case 'selectWhere':
                result = await executeSelectWhereQuery();
                break;
            case 'insert':
                result = await executeInsertQuery();
                break;
            case 'update':
                result = await executeUpdateQuery();
                break;
            case 'delete':
                result = await executeDeleteQuery();
                break;
            case 'exists':
                result = await executeExistsQuery();
                break;
            default:
                result = { error: 'Unknown query type' };
        }
        
        // Display results
        resultsContent.innerHTML = formatQueryResults(result, template);
        resultsDiv.classList.remove('hidden');
        
        showMessage('Query executed successfully!', 'success');
        
        // Refresh data if it was a data-modifying operation
        if (['insert', 'update', 'delete'].includes(template)) {
            await loadData();
        }
        
    } catch (error) {
        resultsContent.innerHTML = `<div class="text-red-600">Error: ${error.message}</div>`;
        resultsDiv.classList.remove('hidden');
        showMessage('Query execution failed', 'error');
    } finally {
        // Reset button
        runBtn.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i> Execute Query';
        runBtn.disabled = false;
        lucide.createIcons();
    }
}

async function executeSelectQuery() {
    const response = await api(`/tables/${currentTable}/records`);
    return {
        type: 'select',
        data: response
    };
}

async function executeSelectWhereQuery() {
    const conditions = {};
    const columns = currentSchema?.columns || [];
    
    // Helper function to convert value based on column type
    function convertValue(columnName, value) {
        if (!value || value.trim() === '') return null;
        
        const column = columns.find(col => col.name === columnName);
        if (!column) return value;
        
        const trimmedValue = value.trim();
        
        if (column.type === 'BOOLEAN') {
            return trimmedValue === 'true';
        } else if (column.type === 'INT') {
            const numValue = parseInt(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'LONG') {
            const numValue = parseInt(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'FLOAT') {
            const numValue = parseFloat(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'DOUBLE') {
            const numValue = parseFloat(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else {
            return trimmedValue;
        }
    }
    
    // Process each column (excluding ID)
    const nonIdColumns = columns.filter(col => col.name !== 'id');
    for (const column of nonIdColumns) {
        const value = document.getElementById(`param_${column.name}`)?.value;
        
        if (value && value.trim() !== '') {
            conditions[column.name] = convertValue(column.name, value);
        }
    }
    
    const response = await api(`/tables/${currentTable}/query`, {
        method: 'POST',
        body: JSON.stringify(conditions)
    });
    
    return {
        type: 'selectWhere',
        data: response,
        filters: Object.entries(conditions).map(([col, val]) => ({ column: col, value: val }))
    };
}

async function executeInsertQuery() {
    const columns = currentSchema?.columns || [];
    const record = {};
    
    columns.forEach(col => {
        if (col.name === 'id') {
            return;
        }
        
        const input = document.getElementById(`param_${col.name}`);
        if (input) {
            if (col.type === 'BOOLEAN') {
                if (input.checked) {
                    record[col.name] = input.checked;
                }
            } else if (col.type === 'INT') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseInt(input.value);
                }
            } else if (col.type === 'LONG') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseInt(input.value);
                }
            } else if (col.type === 'FLOAT') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseFloat(input.value);
                }
            } else if (col.type === 'DOUBLE') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseFloat(input.value);
                }
            } else {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = input.value;
                }
            }
        }
    });
    
    const response = await api(`/tables/${currentTable}/records`, {
        method: 'POST',
        body: JSON.stringify(record)
    });
    
    return {
        type: 'insert',
        success: true,
        insertedRecord: record
    };
}

async function executeUpdateQuery() {
    const recordId = document.getElementById('param_recordId')?.value;
    if (!recordId) {
        throw new Error('Please provide record ID');
    }
    
    const columns = currentSchema?.columns || [];
    const record = {};
    
    columns.forEach(col => {
        const input = document.getElementById(`param_${col.name}`);
        if (input) {
            if (col.type === 'BOOLEAN') {
                if (input.checked) {
                    record[col.name] = input.checked;
                }
            } else if (col.type === 'INT') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseInt(input.value);
                }
            } else if (col.type === 'LONG') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseInt(input.value);
                }
            } else if (col.type === 'FLOAT') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseFloat(input.value);
                }
            } else if (col.type === 'DOUBLE') {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = parseFloat(input.value);
                }
            } else {
                if (input.value && input.value.trim() !== '') {
                    record[col.name] = input.value;
                }
            }
        }
    });
    
    const response = await api(`/tables/${currentTable}/records/${recordId}`, {
        method: 'PUT',
        body: JSON.stringify(record)
    });
    
    return {
        type: 'update',
        success: true,
        recordId: parseInt(recordId)
    };
}

async function executeDeleteQuery() {
    const recordId = document.getElementById('param_recordId')?.value;
    if (!recordId) {
        throw new Error('Please provide record ID');
    }
    
    const response = await api(`/tables/${currentTable}/records/${recordId}`, {
        method: 'DELETE'
    });
    
    return {
        type: 'delete',
        success: true,
        recordId: parseInt(recordId)
    };
}

async function executeExistsQuery() {
    const columnName = document.getElementById('param_columnName')?.value;
    const checkValue = document.getElementById('param_checkValue')?.value;
    const columns = currentSchema?.columns || [];
    
    // Helper function to convert value based on column type
    function convertValue(columnName, value) {
        if (!value || value.trim() === '') return null;
        
        const column = columns.find(col => col.name === columnName);
        if (!column) return value; // Return as string if column not found
        
        const trimmedValue = value.trim();
        
        if (column.type === 'BOOLEAN') {
            return trimmedValue.toLowerCase() === 'true' || trimmedValue === '1';
        } else if (column.type === 'INT') {
            const numValue = parseInt(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'LONG') {
            const numValue = parseInt(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'FLOAT') {
            const numValue = parseFloat(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else if (column.type === 'DOUBLE') {
            const numValue = parseFloat(trimmedValue);
            return isNaN(numValue) ? value : numValue;
        } else {
            return trimmedValue;
        }
    }
    
    let exists = false;
    let filter = null;
    
    // Only check if both values are provided
    if (columnName && columnName.trim() !== '' && checkValue && checkValue.trim() !== '') {
        const conditions = { [columnName]: convertValue(columnName, checkValue) };
        const response = await api(`/tables/${currentTable}/exists`, {
            method: 'POST',
            body: JSON.stringify(conditions)
        });
        exists = response.exists;
        filter = { column: columnName, value: checkValue };
    }
    
    return {
        type: 'exists',
        exists: exists,
        filter: filter
    };
}

function formatQueryResults(result, template) {
    if (result.error) {
        return `<div class="text-red-600 font-mono text-sm">${result.error}</div>`;
    }
    
    let html = `<div class="space-y-3">`;
    
    // Execution info
    html += `<div class="text-sm text-gray-600">
        <span class="font-medium">Query Type:</span> ${template.toUpperCase()}
    </div>`;
    
    // Results based on type
    if (result.type === 'select' || result.type === 'selectWhere') {
        html += `<div class="text-sm text-gray-600 mb-2">
            <span class="font-medium">Records Found:</span> ${result.data ? result.data.length : 0}
        </div>`;
        
        if (result.data && result.data.length > 0) {
            const columns = currentSchema?.columns || [];
            html += `<div class="overflow-x-auto">
                <table class="w-full text-sm">
                    <thead class="bg-gray-100">
                        <tr>
                            ${columns.map(col => `<th class="px-3 py-2 text-left">${col.name}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${result.data.map(record => `
                            <tr class="border-t">
                                ${columns.map(col => `<td class="px-3 py-2">${formatValue(record[col.name], col.type)}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>`;
        } else {
            html += `<div class="text-gray-500 italic">No records found</div>`;
        }
    } else if (result.type === 'insert') {
        html += `<div class="text-green-600 font-medium">✓ Record inserted successfully</div>`;
        html += `<div class="mt-2 text-sm">
            <span class="font-medium">Inserted Data:</span>
            <pre class="mt-1 p-2 bg-gray-100 rounded text-xs">${JSON.stringify(result.insertedRecord, null, 2)}</pre>
        </div>`;
    } else if (result.type === 'update') {
        html += `<div class="text-green-600 font-medium">✓ Record ${result.recordId} updated successfully</div>`;
    } else if (result.type === 'delete') {
        html += `<div class="text-green-600 font-medium">✓ Record ${result.recordId} deleted successfully</div>`;
    } else if (result.type === 'exists') {
        const existsIcon = result.exists ? '✓' : '✗';
        const existsColor = result.exists ? 'text-green-600' : 'text-red-600';
        const existsText = result.exists ? 'Record exists' : 'Record does not exist';
        
        html += `<div class="text-2xl font-bold ${existsColor}">${existsIcon}</div>`;
        html += `<div class="text-sm text-gray-600">${existsText}</div>`;
        if (result.filter) {
            html += `<div class="text-xs text-gray-500 mt-1">
                Checked: ${result.filter.column} = "${result.filter.value}"
            </div>`;
        }
    }
    
    html += `</div>`;
    return html;
}

function setupParameterDependencies() {
    // Handle select dependencies (show/hide parameters based on select value)
    const selects = document.querySelectorAll('select');
    selects.forEach(select => {
        select.addEventListener('change', function() {
            const dependentInputs = document.querySelectorAll(`[data-depends-on="${this.id}"]`);
            dependentInputs.forEach(input => {
                const paramName = input.id.replace('param_', '');
                const param = getParametersForTemplate(document.getElementById('queryTemplate').value)
                    .find(p => p.name === paramName);
                
                if (param && param.showWhen) {
                    if (param.showWhen.includes(this.value)) {
                        input.classList.remove('hidden');
                    } else {
                        input.classList.add('hidden');
                    }
                }
            });
        });
    });
    
    // Handle checkbox dependencies (show/hide parameters based on checkbox state)
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const dependentInputs = document.querySelectorAll(`[data-depends-on="${this.id}"]`);
            dependentInputs.forEach(input => {
                if (this.checked) {
                    input.classList.remove('hidden');
                } else {
                    input.classList.add('hidden');
                }
            });
        });
    });
}

function setupParameterChangeListeners() {
    // Add change listeners to all parameter inputs
    const inputs = document.querySelectorAll('#parametersContainer input, #parametersContainer select');
    inputs.forEach(input => {
        input.addEventListener('input', updateJavaCodeWithParameters);
        input.addEventListener('change', updateJavaCodeWithParameters);
    });
}

function updateJavaCodeWithParameters() {
    const template = document.getElementById('queryTemplate').value;
    const javaCodeDisplay = document.getElementById('javaCodeDisplay');
    
    // Get current parameter values
    const parameters = getParametersForTemplate(template);
    const paramValues = {};
    
    parameters.forEach(param => {
        const input = document.getElementById(`param_${param.name}`);
        if (input) {
            if (param.type === 'checkbox') {
                if (input.checked) {
                    paramValues[param.name] = input.checked;
                }
            } else {
                const value = input.value.trim();
                if (value !== '') {
                    paramValues[param.name] = value;
                }
            }
        }
    });
    
    // Generate updated Java code with parameter values
    const updatedCode = generateJavaCodeWithParameters(template, paramValues);
    javaCodeDisplay.textContent = updatedCode;
}

function generateJavaCodeWithParameters(template, paramValues) {
    const tableName = currentTable || 'your_table';
    const columns = currentSchema?.columns || [
        { name: 'id', type: 'INT' },
        { name: 'name', type: 'STRING' },
        { name: 'email', type: 'STRING' }
    ];
    
    switch (template) {
        case 'select':
            return `// Get all records from ${tableName}
Table table = database.table("${tableName}");
List<Map<String, Object>> records = table.findMany();

// Print results
for (Map<String, Object> record : records) {
    System.out.println(record);
}`;

        case 'selectWhere':
            const columns = currentSchema?.columns || [];
            const nonIdColumns = columns.filter(col => col.name !== 'id');
            const conditions = [];
            
            for (const column of nonIdColumns) {
                const value = paramValues[column.name];
                if (value && value.trim() !== '') {
                    if (column.type === 'BOOLEAN') {
                        conditions.push(`conditions.put("${column.name}", ${value === 'true'});`);
                    } else {
                        conditions.push(`conditions.put("${column.name}", "${value}");`);
                    }
                }
            }
            
            const conditionsCode = conditions.length > 0 ? conditions.join('\n') : '// No conditions specified - will return all records';
            
            return `// Find records with filters
Table table = database.table("${tableName}");
Map<String, Object> conditions = new HashMap<>();
${conditionsCode}
List<Map<String, Object>> records = table.findMany(conditions);

// Print results
for (Map<String, Object> record : records) {
    System.out.println(record);
}`;

        case 'insert':
            const insertParams = columns.filter(col => col.name !== 'id' && paramValues[col.name]).map(col => {
                const value = paramValues[col.name];
                return `record.put("${col.name}", "${value}");`;
            }).join('\n');
            return `// Insert new record into ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> record = new HashMap<>();
${insertParams}
table.insert(record);`;

        case 'update':
            const recordId = paramValues.recordId || '1';
            const updateParams = columns.filter(col => paramValues[col.name]).map(col => {
                const value = paramValues[col.name];
                return `updatedRecord.put("${col.name}", "${value}");`;
            }).join('\n');
            return `// Update record in ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> updatedRecord = new HashMap<>();
${updateParams}
table.update(${recordId}, updatedRecord);`;

        case 'delete':
            const deleteRecordId = paramValues.recordId || '1';
            return `// Delete record from ${tableName}
Table table = database.table("${tableName}");
table.delete(${deleteRecordId});`;

        case 'exists':
            const existsColumnName = paramValues.columnName || 'id';
            const existsCheckValue = paramValues.checkValue || 'example';
            return `// Check if record exists in ${tableName}
Table table = database.table("${tableName}");
Map<String, Object> conditions = new HashMap<>();
conditions.put("${existsColumnName}", "${existsCheckValue}");
boolean exists = table.exists(conditions);
System.out.println("Record exists: " + exists);`;

        default:
            return '// Select a query template to see the Java code';
    }
}

function clearQuery() {
    document.getElementById('queryTemplate').value = 'select';
    document.getElementById('queryResults').classList.add('hidden');
    updateQueryTemplate();
}

// Transaction Interface Functions
function toggleTransactionInterface() {
    const transactionInterface = document.getElementById('transactionInterface');
    const dataView = document.getElementById('dataView');
    const queryInterface = document.getElementById('queryInterface');
    const isHidden = transactionInterface.classList.contains('hidden');
    
    if (isHidden) {
        transactionInterface.classList.remove('hidden');
        dataView.classList.add('hidden');
        queryInterface.classList.add('hidden');
        addTransactionOperation(); // Add first operation
    } else {
        transactionInterface.classList.add('hidden');
        dataView.classList.remove('hidden');
    }
}

function addTransactionOperation() {
    const container = document.getElementById('transactionOperations');
    const operationId = Date.now();
    
    const operationHtml = `
        <div class="p-4 bg-purple-50 border border-purple-200 rounded-lg" data-operation-id="${operationId}">
            <div class="flex items-center justify-between mb-4">
                <h4 class="text-sm font-medium text-purple-700">Operation ${container.children.length + 1}</h4>
                <button type="button" class="p-1 text-red-600 hover:bg-red-50 rounded-lg" onclick="removeTransactionOperation(${operationId})">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>
            
            <div class="grid grid-cols-1 gap-4">
                <div>
                    <label class="block text-xs font-medium text-purple-700 mb-1">Operation Type</label>
                    <select class="operation-type w-full px-3 py-2 text-sm border border-purple-300 rounded-lg bg-white" onchange="updateTransactionOperationFields(${operationId})">
                        <option value="insert">INSERT</option>
                        <option value="update">UPDATE</option>
                        <option value="delete">DELETE</option>
                    </select>
                </div>
                
                <div id="record-id-field-${operationId}" class="hidden">
                    <label class="block text-xs font-medium text-purple-700 mb-1">Record ID</label>
                    <input type="number" class="operation-record-id w-full px-3 py-2 text-sm border border-purple-300 rounded-lg" placeholder="Enter record ID" min="1">
                </div>
                
                <div id="data-fields-${operationId}" class="space-y-3">
                    <!-- Dynamic fields will be generated here -->
                </div>
            </div>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', operationHtml);
    lucide.createIcons();
    
    // Initialize fields for the first operation
    updateTransactionOperationFields(operationId);
}

function updateTransactionOperationFields(operationId) {
    const operationElement = document.querySelector(`[data-operation-id="${operationId}"]`);
    const operationType = operationElement.querySelector('.operation-type').value;
    const recordIdField = document.getElementById(`record-id-field-${operationId}`);
    const dataFieldsContainer = document.getElementById(`data-fields-${operationId}`);
    
    // Show/hide record ID field based on operation type
    if (operationType === 'update' || operationType === 'delete') {
        recordIdField.classList.remove('hidden');
    } else {
        recordIdField.classList.add('hidden');
    }
    
    // Generate appropriate data fields based on operation type
    if (operationType === 'delete') {
        dataFieldsContainer.innerHTML = '<p class="text-sm text-gray-500 italic">No data fields needed for DELETE operation</p>';
    } else {
        // Generate fields for INSERT and UPDATE operations
        const columns = currentSchema?.columns || [];
        const nonIdColumns = columns.filter(col => col.name !== 'id');
        
        if (nonIdColumns.length === 0) {
            dataFieldsContainer.innerHTML = '<p class="text-sm text-gray-500 italic">No data fields available</p>';
        } else {
            dataFieldsContainer.innerHTML = nonIdColumns.map(col => {
                const fieldId = `field-${operationId}-${col.name}`;
                const inputType = ['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(col.type) ? 'number' : 'text';
                const step = col.type.includes('FLOAT') || col.type.includes('DOUBLE') ? 'step="any"' : '';
                const placeholder = `Enter ${col.name}`;
                
                if (col.type === 'BOOLEAN') {
                    return `
                        <div>
                            <label class="block text-xs font-medium text-purple-700 mb-1">${col.name} <span class="text-gray-400">(${col.type})</span></label>
                            <select id="${fieldId}" class="transaction-field w-full px-3 py-2 text-sm border border-purple-300 rounded-lg bg-white" data-field="${col.name}" data-type="${col.type}">
                                <option value="">Select value</option>
                                <option value="true">True</option>
                                <option value="false">False</option>
                            </select>
                        </div>
                    `;
                } else {
                    return `
                        <div>
                            <label class="block text-xs font-medium text-purple-700 mb-1">${col.name} <span class="text-gray-400">(${col.type})</span></label>
                            <input type="${inputType}" id="${fieldId}" ${step} class="transaction-field w-full px-3 py-2 text-sm border border-purple-300 rounded-lg" placeholder="${placeholder}" data-field="${col.name}" data-type="${col.type}">
                        </div>
                    `;
                }
            }).join('');
        }
    }
}

function removeTransactionOperation(operationId) {
    const container = document.getElementById('transactionOperations');
    const operations = container.querySelectorAll('[data-operation-id]');
    
    if (operations.length > 1) {
        container.querySelector(`[data-operation-id="${operationId}"]`).remove();
    } else {
        showMessage('Transaction must have at least one operation', 'error');
    }
}

async function executeTransaction() {
    if (!currentTable) {
        showMessage('Please select a table first', 'error');
        return;
    }
    
    const operations = [];
    const operationElements = document.querySelectorAll('#transactionOperations [data-operation-id]');
    
    for (const element of operationElements) {
        const type = element.querySelector('.operation-type').value;
        const recordIdInput = element.querySelector('.operation-record-id');
        const recordId = recordIdInput ? recordIdInput.value : null;
        
        // Build data object from form fields
        const data = {};
        const dataFields = element.querySelectorAll('.transaction-field');
        
        dataFields.forEach(field => {
            const fieldName = field.getAttribute('data-field');
            const fieldType = field.getAttribute('data-type');
            
            if (fieldType === 'BOOLEAN') {
                if (field.value === 'true') {
                    data[fieldName] = true;
                } else if (field.value === 'false') {
                    data[fieldName] = false;
                }
                // If no value selected, don't include the field
            } else if (['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(fieldType)) {
                if (field.value && field.value.trim() !== '') {
                    if (fieldType === 'INT' || fieldType === 'LONG') {
                        data[fieldName] = parseInt(field.value);
                    } else {
                        data[fieldName] = parseFloat(field.value);
                    }
                }
            } else {
                if (field.value && field.value.trim() !== '') {
                    data[fieldName] = field.value;
                }
            }
        });
        
        const operation = { type, data };
        
        if (type === 'update' || type === 'delete') {
            if (!recordId) {
                showMessage('Record ID is required for update and delete operations', 'error');
                return;
            }
            operation.recordId = parseInt(recordId);
        }
        
        // For INSERT, check if all required fields have data
        if (type === 'insert') {
            const columns = currentSchema?.columns || [];
            const nonIdColumns = columns.filter(col => col.name !== 'id');
            const missingFields = nonIdColumns.filter(col => !data.hasOwnProperty(col.name));
            
            if (missingFields.length > 0) {
                const fieldNames = missingFields.map(col => col.name).join(', ');
                showMessage(`Please provide values for all required fields: ${fieldNames}`, 'error');
                return;
            }
        }
        
        // For UPDATE, check if at least one field has data (but not all fields required)
        if (type === 'update' && Object.keys(data).length === 0) {
            showMessage('Please provide at least one field to update', 'error');
            return;
        }
        
        operations.push(operation);
    }
    
    if (operations.length === 0) {
        showMessage('Please add at least one operation', 'error');
        return;
    }
    
    const executeBtn = document.getElementById('executeTransactionBtn');
    const resultsDiv = document.getElementById('transactionResults');
    const resultsContent = document.getElementById('transactionResultsContent');
    
    // Show loading state
    executeBtn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Executing...';
    executeBtn.disabled = true;
    
    try {
        const response = await api(`/tables/${currentTable}/transaction`, {
            method: 'POST',
            body: JSON.stringify({ operations })
        });
        
        if (response.success) {
            resultsContent.innerHTML = `
                <div class="text-green-600 font-medium">✓ Transaction executed successfully</div>
                <div class="text-sm text-gray-600 mt-2">
                    <div>Operations executed: ${response.operationsCount}</div>
                    <div>Message: ${response.message}</div>
                </div>
            `;
            showMessage('Transaction executed successfully!', 'success');
        } else {
            resultsContent.innerHTML = `
                <div class="text-red-600 font-medium">✗ Transaction failed</div>
                <div class="text-sm text-gray-600 mt-2">
                    <div class="font-medium">Error:</div>
                    <div class="mt-1 p-2 bg-red-50 border border-red-200 rounded text-xs font-mono">${response.error}</div>
                </div>
            `;
            showMessage(`Transaction failed: ${response.error}`, 'error');
        }
        
        resultsDiv.classList.remove('hidden');
        
        // Refresh data
        await loadData();
        
    } catch (error) {
        resultsContent.innerHTML = `
            <div class="text-red-600 font-medium">✗ Transaction failed</div>
            <div class="text-sm text-gray-600 mt-2">
                <div class="font-medium">Error:</div>
                <div class="mt-1 p-2 bg-red-50 border border-red-200 rounded text-xs font-mono">${error.message}</div>
            </div>
        `;
        resultsDiv.classList.remove('hidden');
        showMessage(`Transaction execution failed: ${error.message}`, 'error');
    } finally {
        executeBtn.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i> Execute Transaction';
        executeBtn.disabled = false;
        lucide.createIcons();
    }
}

function clearTransaction() {
    document.getElementById('transactionOperations').innerHTML = '';
    document.getElementById('transactionResults').classList.add('hidden');
    addTransactionOperation();
}

window.removeTransactionOperation = removeTransactionOperation;
window.updateTransactionOperationFields = updateTransactionOperationFields;
