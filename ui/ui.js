let currentTable = null;
let currentSchema = null;
let currentData = [];
let currentPage = 1;
const pageSize = 10;

document.addEventListener('DOMContentLoaded', init);

async function init() {
    try {
        lucide.createIcons();
        setupEvents();
        await loadTables();
        updateConnectionStatus(true);
    } catch (error) {
        console.error('Init error:', error);
        updateConnectionStatus(false);
        showMessage('Failed to connect to database', 'error');
    }
}

function setupEvents() {
    // Table actions
    document.getElementById('createTableBtn').onclick = openCreateModal;
    document.getElementById('emptyStateCreateBtn').onclick = openCreateModal;
    document.getElementById('refreshTablesBtn').onclick = loadTables;
    document.getElementById('dropTableBtn').onclick = dropTable;
    
    // Record actions
    document.getElementById('insertRecordBtn').onclick = openInsertModal;
    document.getElementById('refreshDataBtn').onclick = loadData;
    
    // Query interface
    document.getElementById('toggleQueryBtn').onclick = toggleQueryInterface;
    document.getElementById('queryTemplate').onchange = updateQueryTemplate;
    document.getElementById('runQueryBtn').onclick = executeQuery;
    document.getElementById('clearQueryBtn').onclick = clearQuery;
    
    // Transaction interface
    document.getElementById('toggleTransactionBtn').onclick = toggleTransactionInterface;
    document.getElementById('addOperationBtn').onclick = addTransactionOperation;
    document.getElementById('executeTransactionBtn').onclick = executeTransaction;
    document.getElementById('clearTransactionBtn').onclick = clearTransaction;
    
    // Pagination
    document.getElementById('prevPageBtn').onclick = () => changePage(-1);
    document.getElementById('nextPageBtn').onclick = () => changePage(1);
    
    // Forms
    document.getElementById('createTableForm').onsubmit = createTable;
    document.getElementById('recordForm').onsubmit = saveRecord;
    
    // Add column button
    document.getElementById('addColumnBtn').onclick = addColumnField;
}

// Connection status
function updateConnectionStatus(connected) {
    const dot = document.getElementById('connectionStatus');
    const text = document.getElementById('connectionText');

    if (connected) {
        dot.className = 'w-2 h-2 rounded-full bg-green-500';
        text.textContent = 'Connected';
    } else {
        dot.className = 'w-2 h-2 rounded-full bg-red-500';
        text.textContent = 'Disconnected';
    }
}

// Tables management
async function loadTables() {
    try {
        const tables = await api('/tables');
        const container = document.getElementById('tablesList');
        
        if (!tables || tables.length === 0) {
            container.innerHTML = '<div class="text-center py-4 text-sm text-gray-500">No tables yet</div>';
            return;
        }

        container.innerHTML = tables.map(table => `
            <button class="table-item w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-left ${currentTable === table.name ? 'bg-blue-50 text-blue-700' : ''}" 
                    onclick="selectTable('${table.name}')">
                <i data-lucide="table" class="w-4 h-4"></i>
                <span class="flex-1 truncate">${table.name}</span>
            </button>
        `).join('');

        lucide.createIcons();
    } catch (error) {
        showMessage('Failed to load tables', 'error');
    }
}

async function selectTable(tableName) {
    try {
        const tables = await api('/tables');
        const table = tables.find(t => t.name === tableName);
        
        if (!table) throw new Error('Table not found');
        
        currentTable = tableName;
        currentSchema = { columns: table.columns };
        currentPage = 1;
        
        // Update UI
        document.getElementById('currentTableName').textContent = tableName;
        document.getElementById('currentTableInfo').textContent = `${table.columns.length} columns`;
        document.getElementById('tableActions').classList.remove('hidden');
        document.getElementById('emptyState').classList.add('hidden');
        document.getElementById('dataView').classList.remove('hidden');

        await loadData();
        await loadTables(); // Refresh table list to update selection
    } catch (error) {
        showMessage('Failed to load table', 'error');
    }
}

async function loadData() {
    if (!currentTable) return;
    
    try {
        const data = await api(`/tables/${currentTable}/records`);
        currentData = data;
        
        // Pagination
        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        const pageData = data.slice(start, end);
        
        renderTable(pageData, data.length);
    } catch (error) {
        showMessage('Failed to load data', 'error');
    }
}

function renderTable(data) {
    const thead = document.querySelector('#dataTable thead');
    const tbody = document.getElementById('dataTableBody');
    const columns = currentSchema.columns;

    // Headers
    thead.innerHTML = `
        <tr>
            ${columns.map(col => `
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    ${col.name} <span class="text-gray-400">(${col.type})</span>
                </th>
            `).join('')}
            <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
        </tr>
    `;

    // Rows
    if (!data || data.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="${columns.length + 1}" class="px-6 py-12 text-center text-gray-500">
                    <i data-lucide="inbox" class="w-12 h-12 text-gray-300 mx-auto mb-3"></i>
                        <p>No records found</p>
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = data.map((row, idx) => `
            <tr class="hover:bg-gray-50">
                ${columns.map(col => `
                    <td class="px-6 py-4 text-sm text-gray-900">
                        ${formatValue(row[col.name], col.type)}
                    </td>
                `).join('')}
                <td class="px-6 py-4 text-right text-sm">
                    <button onclick="editRecord(${idx})" class="text-blue-600 hover:text-blue-900 mr-3">
                        <i data-lucide="edit-2" class="w-4 h-4"></i>
                    </button>
                    <button onclick="deleteRecord(${idx})" class="text-red-600 hover:text-red-900">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    lucide.createIcons();
    updatePagination(data.length);
}

function formatValue(value, type) {
    if (value === null || value === undefined) return '<span class="text-gray-400">NULL</span>';
    if (type === 'BOOLEAN') {
        return value ? '<span class="text-green-600">✓ true</span>' : '<span class="text-red-600">✗ false</span>';
    }
    return value;
}

function updatePagination(totalCount) {
    const from = (currentPage - 1) * pageSize + 1;
    const to = Math.min(currentPage * pageSize, totalCount);

    document.getElementById('recordStart').textContent = totalCount > 0 ? from : 0;
    document.getElementById('recordEnd').textContent = to;
    document.getElementById('recordTotal').textContent = totalCount;

    document.getElementById('prevPageBtn').disabled = currentPage === 1;
    document.getElementById('nextPageBtn').disabled = to >= totalCount;
}

function changePage(delta) {
    currentPage += delta;
    loadData();
}

function openCreateModal() {
    document.getElementById('createTableModal').classList.remove('hidden');
    document.getElementById('tableNameInput').value = '';
    document.getElementById('columnsContainer').innerHTML = '';
    
    // Add ID column first (non-editable)
    addIdColumn();
    addColumnField();
    lucide.createIcons();
}

function addIdColumn() {
    const container = document.getElementById('columnsContainer');
    
    container.insertAdjacentHTML('beforeend', `
        <div class="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg" data-column-id="id-column">
            <div class="flex-1 grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-medium text-blue-700 mb-1">Column Name</label>
                    <input type="text" class="column-name w-full px-3 py-2 text-sm border border-blue-300 rounded-lg bg-blue-50 text-blue-700" value="id" readonly>
                </div>
                <div>
                    <label class="block text-xs font-medium text-blue-700 mb-1">Data Type</label>
                    <select class="column-type w-full px-3 py-2 text-sm border border-blue-300 rounded-lg bg-blue-50 text-blue-700" disabled>
                        <option value="INT" selected>INT</option>
                    </select>
                </div>
            </div>
            <div class="mt-6 p-2 text-blue-600">
                <i data-lucide="lock" class="w-4 h-4"></i>
            </div>
        </div>
    `);
}

function closeCreateModal() {
    document.getElementById('createTableModal').classList.add('hidden');
}

function addColumnField() {
    const container = document.getElementById('columnsContainer');
    const id = Date.now();

    container.insertAdjacentHTML('beforeend', `
        <div class="flex items-start gap-3 p-4 bg-gray-50 rounded-lg" data-column-id="${id}">
            <div class="flex-1 grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-medium text-gray-700 mb-1">Column Name</label>
                    <input type="text" class="column-name w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" placeholder="e.g., name, email" required>
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-700 mb-1">Data Type</label>
                    <select class="column-type w-full px-3 py-2 text-sm border border-gray-300 rounded-lg">
                        <option value="STRING">STRING</option>
                        <option value="INT">INT</option>
                        <option value="LONG">LONG</option>
                        <option value="FLOAT">FLOAT</option>
                        <option value="DOUBLE">DOUBLE</option>
                        <option value="BOOLEAN">BOOLEAN</option>
                    </select>
                </div>
            </div>
            <button type="button" class="mt-6 p-2 text-red-600 hover:bg-red-50 rounded-lg" onclick="removeColumnField(${id})">
                <i data-lucide="x" class="w-4 h-4"></i>
            </button>
        </div>
    `);

    lucide.createIcons();
}

function removeColumnField(id) {
    const container = document.getElementById('columnsContainer');
    const columns = container.querySelectorAll('[data-column-id]');

    // Prevent removing ID column
    if (id === 'id-column') {
        showMessage('ID column cannot be removed', 'error');
        return;
    }
    
    // Count only removable columns (excluding ID column)
    const removableColumns = container.querySelectorAll('[data-column-id]:not([data-column-id="id-column"])');
    
    if (removableColumns.length > 1) {
        container.querySelector(`[data-column-id="${id}"]`).remove();
    } else {
        showMessage('Table must have at least one user-defined column', 'error');
    }
}

async function createTable(e) {
    e.preventDefault();

    const tableName = document.getElementById('tableNameInput').value.trim();
    const columnElements = document.querySelectorAll('#columnsContainer [data-column-id]');

    const columns = Array.from(columnElements).map(el => ({
        name: el.querySelector('.column-name').value.trim(),
        type: el.querySelector('.column-type').value
    }));

    if (!tableName || columns.length === 0) {
        showMessage('Please provide table name and at least one column', 'error');
        return;
    }

    // Ensure ID column is first
    const idColumn = columns.find(col => col.name === 'id');
    const otherColumns = columns.filter(col => col.name !== 'id');
    const orderedColumns = idColumn ? [idColumn, ...otherColumns] : columns;
    
    try {
        await api('/tables', {
            method: 'POST',
            body: JSON.stringify({ name: tableName, columns: orderedColumns })
        });

        showMessage(`Table "${tableName}" created successfully`, 'success');
        closeCreateModal();
        await loadTables();
        await selectTable(tableName);
    } catch (error) {
        showMessage(error.message || 'Failed to create table', 'error');
    }
}

async function dropTable() {
    if (!currentTable) return;
    
    if (!confirm(`Drop table "${currentTable}"? This cannot be undone.`)) return;
    if (!confirm('This will delete all data. Type YES to confirm.')) return;
    
    try {
        await api(`/tables/${currentTable}`, { method: 'DELETE' });
        
        showMessage(`Table "${currentTable}" dropped successfully`, 'success');
        
        currentTable = null;
        currentSchema = null;

        document.getElementById('tableActions').classList.add('hidden');
        document.getElementById('dataView').classList.add('hidden');
        document.getElementById('emptyState').classList.remove('hidden');
        document.getElementById('currentTableName').textContent = 'Select a Table';
        document.getElementById('currentTableInfo').textContent = 'Choose a table from the sidebar or create a new one';

        await loadTables();
    } catch (error) {
        showMessage('Failed to drop table', 'error');
    }
}

// Record management
function openInsertModal() {
    document.getElementById('recordModalTitle').textContent = 'Insert Record';
    // Clear any stored record ID for new insertions
    document.getElementById('recordModal').removeAttribute('data-record-id');
    openRecordModal();
}

function editRecord(rowIndex) {
    document.getElementById('recordModalTitle').textContent = 'Edit Record';
    // Store the record ID for editing
    document.getElementById('recordModal').setAttribute('data-record-id', currentData[rowIndex].id);
    openRecordModal(currentData[rowIndex]);
}

function openRecordModal(existingData = null) {
    const container = document.getElementById('recordFieldsContainer');
    const columns = currentSchema.columns;

    container.innerHTML = columns.map(col => {
        const value = existingData ? existingData[col.name] : '';

        // Show ID field as read-only for viewing only
        if (col.name === 'id') {
            const displayValue = (value !== null && value !== undefined && value !== '') ? value : 'Auto-generated';
            return `
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">${col.name} <span class="text-gray-400 text-xs">(${col.type}) - Auto-generated</span></label>
                    <input type="text" value="${displayValue}" readonly class="w-full px-4 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed">
                </div>
            `;
        }

        if (col.type === 'BOOLEAN') {
            return `
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">${col.name}</label>
                    <label class="inline-flex items-center">
                        <input type="checkbox" name="${col.name}" ${value ? 'checked' : ''} class="w-4 h-4 text-blue-600 border-gray-300 rounded">
                        <span class="ml-2 text-sm text-gray-600">True</span>
                    </label>
                </div>
            `;
        }

        const inputType = ['INT', 'LONG', 'FLOAT', 'DOUBLE'].includes(col.type) ? 'number' : 'text';
        const step = col.type.includes('FLOAT') || col.type.includes('DOUBLE') ? 'step="any"' : '';

        return `
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">${col.name} <span class="text-gray-400 text-xs">(${col.type})</span></label>
                <input type="${inputType}" name="${col.name}" value="${value || ''}" ${step} class="w-full px-4 py-2 border border-gray-300 rounded-lg" placeholder="Enter ${col.name}">
            </div>
        `;
    }).join('');

    document.getElementById('recordModal').classList.remove('hidden');
    lucide.createIcons();
}

function closeRecordModal() {
    document.getElementById('recordModal').classList.add('hidden');
}

async function saveRecord(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const record = {};
    const isEdit = document.getElementById('recordModalTitle').textContent === 'Edit Record';

    currentSchema.columns.forEach(col => {
        if (col.name === 'id') {
            return;
        }

        const value = formData.get(col.name);

        if (col.type === 'BOOLEAN') {
            record[col.name] = value === 'on';
        } else if (col.type === 'INT') {
            if (value && value.trim() !== '') {
                record[col.name] = parseInt(value);
            }
        } else if (col.type === 'LONG') {
            if (value && value.trim() !== '') {
                record[col.name] = parseInt(value);
            }
        } else if (col.type === 'FLOAT') {
            if (value && value.trim() !== '') {
                const floatValue = parseFloat(value);
                // Ensure it's sent as a float by adding .0 if it's a whole number
                record[col.name] = floatValue % 1 === 0 ? floatValue + 0.0 : floatValue;
            }
        } else if (col.type === 'DOUBLE') {
            if (value && value.trim() !== '') {
                record[col.name] = parseFloat(value);
            }
        } else {
            if (value && value.trim() !== '') {
                record[col.name] = value;
            }
        }
    });

    // For INSERT operations, validate that all required fields are provided
    if (!isEdit) {
        const columns = currentSchema.columns;
        const nonIdColumns = columns.filter(col => col.name !== 'id');
        const missingFields = nonIdColumns.filter(col => !record.hasOwnProperty(col.name));
        
        if (missingFields.length > 0) {
            const fieldNames = missingFields.map(col => col.name).join(', ');
            showMessage(`Please provide values for all required fields: ${fieldNames}`, 'error');
            return;
        }
    }

    try {
        if (isEdit) {
            const recordId = document.getElementById('recordModal').getAttribute('data-record-id');
            
            if (recordId) {
                await api(`/tables/${currentTable}/records/${recordId}`, {
                    method: 'PUT',
                    body: JSON.stringify(record)
                });
                showMessage('Record updated successfully', 'success');
            } else {
                showMessage('Record ID not found', 'error');
                return;
            }
        } else {
            await api(`/tables/${currentTable}/records`, {
                method: 'POST',
                body: JSON.stringify(record)
            });
            showMessage('Record inserted successfully', 'success');
        }

        closeRecordModal();
        await loadData();
    } catch (error) {
        showMessage(error.message || 'Failed to save record', 'error');
    }
}

async function deleteRecord(rowIndex) {
    const record = currentData[rowIndex];
    
    if (!confirm('Delete this record?')) return;
    
    try {
        await api(`/tables/${currentTable}/records/${record.id}`, { method: 'DELETE' });
        showMessage('Record deleted successfully', 'success');
        await loadData();
    } catch (error) {
        showMessage('Failed to delete record', 'error');
    }
}

// Utility functions
function showMessage(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const id = Date.now();

    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        info: 'bg-blue-500'
    };

    const icons = {
        success: 'check-circle',
        error: 'alert-circle',
        info: 'info'
    };

    const toast = document.createElement('div');
    toast.className = `flex items-center gap-3 px-6 py-4 ${colors[type]} text-white rounded-lg shadow-lg max-w-md`;
    toast.innerHTML = `
        <i data-lucide="${icons[type]}" class="w-5 h-5"></i>
        <span class="flex-1">${message}</span>
        <button onclick="this.parentElement.remove()">
            <i data-lucide="x" class="w-4 h-4"></i>
        </button>
    `;

    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => toast.remove(), 5000);
}

// Global functions for onclick handlers
window.closeCreateTableModal = closeCreateModal;
window.closeRecordModal = closeRecordModal;
window.removeColumnField = removeColumnField;
window.selectTable = selectTable;
window.editRecord = editRecord;
window.deleteRecord = deleteRecord;
