/**
 * OpenRing Cloud Sync Frontend Application
 * 响应式Web界面，支持设备管理和文件管理
 */

class OpenRingApp {
    constructor() {
        this.apiBase = window.location.origin;
        this.apiPath = '/api';
        this.currentPage = 'devices';
        this.devices = [];
        this.files = [];
        this.currentFileOffset = 0;
        this.fileLimit = 20;
        this.currentUser = null;
        this.authToken = null;
        this.selectedFileIds = new Set(); // 选中的文件ID集合

        this.init();
    }

    init() {
        // 检查用户认证状态
        this.checkAuth();
        this.setupNavigation();
        this.loadDevices();
        this.loadFiles();
        this.setupEventListeners();

        // 强制检查并添加用户菜单
        setTimeout(() => {
            if (this.authToken && !document.getElementById('user-menu')) {
                if (!this.currentUser) {
                    this.currentUser = {
                        email: 'admin@example.com',
                        role: 'admin'
                    };
                }
                this.addUserMenu();
                console.log('Force added user menu');
            }
        }, 500);

        // Initialize visualization after a delay to ensure all scripts are loaded
        setTimeout(() => {
            if (typeof DataVisualization !== 'undefined') {
                this.visualization = new DataVisualization(this);
            }
        }, 100);
    }

    checkAuth() {
        // 检查本地存储的认证信息
        this.authToken = localStorage.getItem('auth_token');
        const userInfo = localStorage.getItem('user_info');

        if (userInfo) {
            try {
                this.currentUser = JSON.parse(userInfo);
                this.updateUIForUser();
            } catch (e) {
                console.error('Invalid user info in localStorage');
                this.clearAuth();
                this.redirectToLogin();
            }
        } else {
            // 如果没有用户信息，重定向到登录页面
            console.log('No user authentication found, redirecting to login...');
            this.redirectToLogin();
        }
    }

    updateUIForUser() {
        if (this.currentUser) {
            // 添加用户信息到导航栏
            this.addUserMenu();
        }
    }

    addUserMenu() {
        const navbar = document.querySelector('.navbar');
        const languageBtn = document.getElementById('language-toggle');
        const existingUserMenu = document.getElementById('user-menu');

        if (existingUserMenu) {
            existingUserMenu.remove();
        }

        const userMenu = document.createElement('div');
        userMenu.id = 'user-menu';
        userMenu.innerHTML = `
            <div class="user-info">
                <span class="user-email">${this.currentUser.email}</span>
                <span class="user-role">${this.currentUser.role === 'admin' ? '管理员' : '用户'}</span>
            </div>
            <button id="logout-btn" class="logout-btn">退出登录</button>
        `;

        // 添加样式
        const existingStyle = document.getElementById('user-menu-style');
        if (!existingStyle) {
            const style = document.createElement('style');
            style.id = 'user-menu-style';
            style.textContent = `
                #user-menu {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    color: #666666;
                    font-size: 0.9rem;
                    margin-right: 1rem;
                }
                .user-info {
                    display: flex;
                    flex-direction: column;
                    align-items: flex-end;
                }
                .user-email {
                    color: #333333;
                    font-weight: 500;
                }
                .user-role {
                    color: #666666;
                    font-size: 0.8rem;
                }
                .logout-btn {
                    background: #2196F3;
                    border: 1px solid #1976D2;
                    color: white;
                    padding: 0.5rem 1rem;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 0.9rem;
                    white-space: nowrap;
                    font-weight: 500;
                }
                .logout-btn:hover {
                    background: #1976D2;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                }
            `;
            document.head.appendChild(style);
        }

        // 将用户菜单插入到语言按钮之前
        if (languageBtn) {
            navbar.insertBefore(userMenu, languageBtn);
        } else {
            navbar.appendChild(userMenu);
        }

        // 添加退出登录事件
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.logout();
        });
    }

    logout() {
        this.clearAuth();
        window.location.href = '/login.html';
    }

    clearAuth() {
        this.authToken = null;
        this.currentUser = null;
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_info');
    }

    redirectToLogin() {
        console.log('Redirecting to login page...');
        window.location.href = '/login.html';
    }

    // 统一的API调用方法，自动添加认证头
    async apiCall(endpoint, options = {}) {
        const url = `${this.apiBase}${this.apiPath}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        // 如果有认证token，添加Authorization头
        if (this.authToken) {
            headers.Authorization = `Bearer ${this.authToken}`;
        }

        const fetchOptions = {
            ...options,
            headers
        };

        try {
            const response = await fetch(url, fetchOptions);

            // 如果返回401，说明token已失效，跳转登录页
            if (response.status === 401) {
                this.clearAuth();
                window.location.href = '/login.html';
                return null;
            }

            return response;
        } catch (error) {
            console.error('API call error:', error);
            throw error;
        }
    }

    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                this.switchPage(page);
            });
        });
    }

    switchPage(page) {
        // 更新导航状态
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        document.querySelector(`[data-page="${page}"]`).classList.add('active');

        // 显示对应页面
        document.querySelectorAll('.page').forEach(p => {
            p.classList.remove('active');
        });
        document.getElementById(`${page}-page`).classList.add('active');

        this.currentPage = page;

        // 根据页面加载数据
        if (page === 'devices' && this.devices.length === 0) {
            this.loadDevices();
        } else if (page === 'files' && this.files.length === 0) {
            this.loadFiles();
        } else if (page === 'visualization') {
            if (this.visualization) {
                this.visualization.populateFileSelector();
            }
        }
    }

    setupEventListeners() {
        // 文件过滤器
        document.getElementById('device-filter').addEventListener('change', () => {
            this.currentFileOffset = 0;
            this.loadFiles();
        });

        // 刷新按钮
        const refreshDevicesBtn = document.getElementById('refresh-devices-btn');
        if (refreshDevicesBtn) {
            refreshDevicesBtn.addEventListener('click', () => this.loadDevices());
        }

        const refreshFilesBtn = document.getElementById('refresh-files-btn');
        if (refreshFilesBtn) {
            refreshFilesBtn.addEventListener('click', () => {
                this.currentFileOffset = 0;
                this.loadFiles();
            });
        }

        // 可视化按钮
        const loadVisualizationBtn = document.getElementById('load-visualization-btn');
        if (loadVisualizationBtn) {
            loadVisualizationBtn.addEventListener('click', () => {
                if (this.visualization) {
                    this.visualization.loadVisualization();
                }
            });
        }

        // 重置缩放按钮
        const resetZoomBtn = document.getElementById('reset-zoom-btn');
        if (resetZoomBtn) {
            resetZoomBtn.addEventListener('click', () => {
                if (this.visualization) {
                    this.visualization.resetZoom();
                }
            });
        }

        // 播放/暂停按钮
        const playPauseBtn = document.getElementById('play-pause-btn');
        if (playPauseBtn) {
            playPauseBtn.addEventListener('click', () => {
                if (this.visualization) {
                    this.visualization.togglePlayPause();
                }
            });
        }

        // 全选/取消全选复选框
        const selectAllCheckbox = document.getElementById('select-all-checkbox');
        if (selectAllCheckbox) {
            selectAllCheckbox.addEventListener('change', (e) => {
                this.toggleSelectAll(e.target.checked);
            });
        }

        // 批量下载按钮
        const batchDownloadBtn = document.getElementById('batch-download-btn');
        if (batchDownloadBtn) {
            batchDownloadBtn.addEventListener('click', () => {
                this.batchDownloadFiles();
            });
        }

        // 批量删除按钮
        const batchDeleteBtn = document.getElementById('batch-delete-btn');
        if (batchDeleteBtn) {
            batchDeleteBtn.addEventListener('click', () => {
                this.batchDeleteFiles();
            });
        }

        // 取消选择按钮
        const clearSelectionBtn = document.getElementById('clear-selection-btn');
        if (clearSelectionBtn) {
            clearSelectionBtn.addEventListener('click', () => {
                this.clearSelection();
            });
        }

        // 事件委托：处理动态生成的按钮
        document.addEventListener('click', (e) => {
            // 下载按钮
            if (e.target.closest('.download-btn')) {
                const btn = e.target.closest('.download-btn');
                const fileId = btn.dataset.fileId;
                const fileName = btn.dataset.fileName;
                this.downloadFile(fileId, fileName);
            }

            // 删除按钮（单文件删除）
            else if (e.target.closest('.delete-btn')) {
                const btn = e.target.closest('.delete-btn');
                const fileId = btn.dataset.fileId;
                const fileName = btn.dataset.fileName;
                this.deleteFile(fileId, fileName);
            }

            // 可视化按钮
            else if (e.target.closest('.visualize-btn')) {
                const btn = e.target.closest('.visualize-btn');
                const fileId = btn.dataset.fileId;
                const fileName = btn.dataset.fileName;
                this.visualizeFile(fileId, fileName);
            }

            // 分页按钮
            else if (e.target.closest('.pagination-btn') && !e.target.closest('.pagination-btn').disabled) {
                const btn = e.target.closest('.pagination-btn');
                const page = parseInt(btn.dataset.page);
                if (page && page > 0) {
                    this.goToPage(page);
                }
            }
        });

        // 文件复选框变化（事件委托）
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('file-checkbox')) {
                const fileId = e.target.dataset.fileId;
                if (e.target.checked) {
                    this.selectedFileIds.add(fileId);
                } else {
                    this.selectedFileIds.delete(fileId);
                }
                this.updateBatchActionsBar();
            }
        });
    }

    async makeRequest(endpoint, options = {}) {
        try {
            // 使用新的apiCall方法
            const response = await this.apiCall(endpoint, options);

            if (!response) {
                return null; // 已被apiCall处理（如401跳转）
            }

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();

            if (data.code !== 200) {
                throw new Error(data.message || 'API Error');
            }

            return data;
        } catch (error) {
            console.error('API Request failed:', error);
            this.showError(`网络请求失败: ${error.message}`);
            throw error;
        }
    }

    async loadDevices() {
        try {
            this.showLoading('devices-loading');

            const response = await this.makeRequest('/devices');
            this.devices = response.data || [];

            // 如果能成功加载数据但没有用户菜单，说明认证状态有问题，尝试修复
            if (!document.getElementById('user-menu') && this.authToken) {
                console.log('Data loaded but user menu missing, attempting to restore user state...');
                // 尝试从token中获取用户信息或使用默认信息
                if (!this.currentUser) {
                    this.currentUser = {
                        email: 'admin@example.com', // 默认显示
                        role: 'admin'
                    };
                }
                this.updateUIForUser();
            }

            this.renderDevices();
            this.updateDeviceStats();
            this.populateDeviceFilter();

        } catch (error) {
            this.showError('加载设备列表失败');
        } finally {
            this.hideLoading('devices-loading');
        }
    }

    renderDevices() {
        const grid = document.getElementById('devices-grid');

        if (this.devices.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-microchip"></i>
                    <h3>暂无设备</h3>
                    <p>还没有设备注册到系统中</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = this.devices.map(device => `
            <div class="device-card">
                <div class="device-header">
                    <div class="device-name">${this.escapeHtml(device.deviceName)}</div>
                    <div class="device-status ${this.getDeviceStatus(device.lastSeen)}">
                        ${this.getDeviceStatus(device.lastSeen) === 'online' ?
                            (window.i18n ? window.i18n.t('devices.status.online') : '在线') :
                            (window.i18n ? window.i18n.t('devices.status.offline') : '离线')}
                    </div>
                </div>
                <div class="device-info">
                    <div class="device-info-item">
                        <div class="device-info-value">${device.totalFiles}</div>
                        <div class="device-info-label">${window.i18n ? window.i18n.t('devices.card.filecount') : '文件数量'}</div>
                    </div>
                    <div class="device-info-item">
                        <div class="device-info-value">${device.totalSize}</div>
                        <div class="device-info-label">${window.i18n ? window.i18n.t('devices.card.storagesize') : '存储大小'}</div>
                    </div>
                </div>
                <div class="device-meta">
                    <div><strong>${window.i18n ? window.i18n.t('devices.card.deviceid') : '设备ID'}:</strong> ${this.escapeHtml(device.deviceId)}</div>
                    <div><strong>${window.i18n ? window.i18n.t('devices.card.userid') : '用户ID'}:</strong> ${device.userId || (window.i18n ? window.i18n.t('devices.info.unset') : '未设置')}</div>
                    <div><strong>${window.i18n ? window.i18n.t('devices.card.lastseen') : '最后上线'}:</strong> ${this.formatDateTime(device.lastSeen)}</div>
                    <div><strong>${window.i18n ? window.i18n.t('devices.card.created') : '注册时间'}:</strong> ${this.formatDateTime(device.createdAt)}</div>
                </div>
            </div>
        `).join('');
    }

    updateDeviceStats() {
        const totalDevices = this.devices.length;
        const onlineDevices = this.devices.filter(d => this.getDeviceStatus(d.lastSeen) === 'online').length;
        const totalFiles = this.devices.reduce((sum, d) => sum + d.totalFiles, 0);
        const totalSize = this.devices.reduce((sum, d) => {
            // 简单解析大小字符串，这里只是示例
            return sum + this.parseSizeString(d.totalSize);
        }, 0);

        document.getElementById('total-devices').textContent = totalDevices;
        document.getElementById('online-devices').textContent = onlineDevices;
        document.getElementById('total-files').textContent = totalFiles;
        document.getElementById('total-size').textContent = this.formatFileSize(totalSize);
    }

    populateDeviceFilter() {
        const select = document.getElementById('device-filter');
        const currentValue = select.value;

        // 清空并重新填充选项
        select.innerHTML = '<option value="">所有设备</option>';

        this.devices.forEach(device => {
            const option = document.createElement('option');
            option.value = device.deviceId;
            option.textContent = `${device.deviceName} (${device.deviceId})`;
            select.appendChild(option);
        });

        // 恢复之前的选择
        select.value = currentValue;
    }

    async loadFiles() {
        try {
            this.showLoading('files-loading');

            const deviceId = document.getElementById('device-filter').value;

            const params = new URLSearchParams({
                limit: this.fileLimit,
                offset: this.currentFileOffset
            });

            if (deviceId) params.append('deviceId', deviceId);

            const response = await this.makeRequest(`/files?${params}`);
            this.files = response.data.files || [];
            this.totalFiles = response.data.total || 0;

            this.renderFiles();
            this.renderPagination();

        } catch (error) {
            this.showError('加载文件列表失败');
        } finally {
            this.hideLoading('files-loading');
        }
    }

    renderFiles() {
        const tbody = document.getElementById('files-tbody');

        if (this.files.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="empty-state">
                        <i class="fas fa-file-archive"></i>
                        <p>暂无文件数据</p>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.files.map(file => {
            const isChecked = this.selectedFileIds.has(file.fileId);
            return `
            <tr>
                <td class="checkbox-cell">
                    <input type="checkbox" class="file-checkbox" data-file-id="${file.fileId}" ${isChecked ? 'checked' : ''}>
                </td>
                <td class="filename-cell" title="${this.escapeHtml(file.fileName)}">${this.escapeHtml(file.fileName)}</td>
                <td>
                    <div class="user-info">
                        <div class="user-name">${this.escapeHtml(file.userName || file.userId || window.i18n?.t('files.user.unknown') || '未知用户')}</div>
                        ${file.userDescription ? `<div class="user-desc">${this.escapeHtml(file.userDescription)}</div>` : ''}
                    </div>
                </td>
                <td>${this.escapeHtml(file.deviceName || file.deviceId)}</td>
                <td>${this.formatFileSize(file.fileSize)}</td>
                <td>${this.formatDateTime(file.recordTime)}</td>
                <td>${this.formatDateTime(file.uploadTime)}</td>
                <td>
                    <button class="btn btn-sm btn-primary download-btn" data-file-id="${file.fileId}" data-file-name="${this.escapeHtml(file.fileName)}">
                        <i class="fas fa-download"></i>
                        <span data-i18n="files.action.download">下载</span>
                    </button>
                    <button class="btn btn-sm btn-secondary visualize-btn" data-file-id="${file.fileId}" data-file-name="${this.escapeHtml(file.fileName)}">
                        <i class="fas fa-chart-line"></i>
                        <span data-i18n="files.action.visualize">可视化</span>
                    </button>
                    <button class="btn btn-sm btn-danger delete-btn" data-file-id="${file.fileId}" data-file-name="${this.escapeHtml(file.fileName)}">
                        <i class="fas fa-trash-alt"></i>
                        <span data-i18n="files.action.delete">删除</span>
                    </button>
                </td>
            </tr>
        `;
        }).join('');

        // 更新批量操作工具栏
        this.updateBatchActionsBar();
    }

    renderPagination() {
        const pagination = document.getElementById('files-pagination');
        const totalPages = Math.ceil(this.totalFiles / this.fileLimit);
        const currentPage = Math.floor(this.currentFileOffset / this.fileLimit) + 1;

        if (totalPages <= 1) {
            pagination.innerHTML = '';
            return;
        }

        let paginationHtml = '';

        // 上一页
        paginationHtml += `
            <button class="pagination-btn" ${currentPage === 1 ? 'disabled' : ''} data-page="${currentPage - 1}">
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        // 页码
        for (let i = Math.max(1, currentPage - 2); i <= Math.min(totalPages, currentPage + 2); i++) {
            paginationHtml += `
                <button class="pagination-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">
                    ${i}
                </button>
            `;
        }

        // 下一页
        paginationHtml += `
            <button class="pagination-btn" ${currentPage === totalPages ? 'disabled' : ''} data-page="${currentPage + 1}">
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        pagination.innerHTML = paginationHtml;
    }

    goToPage(page) {
        this.currentFileOffset = (page - 1) * this.fileLimit;
        this.loadFiles();
    }

    async downloadFile(fileId, fileName) {
        try {
            const url = `${this.apiBase}${this.apiPath}/files/download/${fileId}`;

            // 创建隐藏的下载链接
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            link.style.display = 'none';

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

        } catch (error) {
            this.showError('文件下载失败');
        }
    }

    visualizeFile(fileId, fileName) {
        // 切换到可视化页面
        this.switchPage('visualization');

        // 设置文件选择器并触发可视化
        const fileSelector = document.getElementById('file-selector');
        if (fileSelector) {
            // 添加选项到文件选择器（如果不存在）
            let option = fileSelector.querySelector(`option[value="${fileId}"]`);
            if (!option) {
                option = document.createElement('option');
                option.value = fileId;
                option.textContent = fileName;
                fileSelector.appendChild(option);
            }

            // 选择文件
            fileSelector.value = fileId;

            // 启用加载按钮
            const loadBtn = document.getElementById('load-visualization-btn');
            if (loadBtn) {
                loadBtn.disabled = false;
            }

            // 自动开始加载可视化
            if (this.visualization) {
                this.visualization.loadVisualization();
            }
        }
    }


    getDeviceStatus(lastSeen) {
        if (!lastSeen) return 'offline';

        const now = new Date();
        const lastSeenDate = new Date(lastSeen);
        const diffMinutes = (now - lastSeenDate) / (1000 * 60);

        // 如果最后上线时间在30分钟内，认为在线
        return diffMinutes <= 30 ? 'online' : 'offline';
    }

    formatDateTime(dateString) {
        if (!dateString) return '未知';

        try {
            const date = new Date(dateString);
            return date.toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (error) {
            return '格式错误';
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        if (typeof bytes === 'string') return bytes;

        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    parseSizeString(sizeStr) {
        if (!sizeStr || typeof sizeStr !== 'string') return 0;

        const match = sizeStr.match(/^([\d.]+)\s*([KMGT]?B)$/i);
        if (!match) return 0;

        const value = parseFloat(match[1]);
        const unit = match[2].toUpperCase();

        const multipliers = { 'B': 1, 'KB': 1024, 'MB': 1024**2, 'GB': 1024**3, 'TB': 1024**4 };
        return value * (multipliers[unit] || 1);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showLoading(elementId) {
        const element = document.getElementById(elementId);
        if (element) element.style.display = 'flex';
    }

    hideLoading(elementId) {
        const element = document.getElementById(elementId);
        if (element) element.style.display = 'none';
    }

    showError(message) {
        // 简单的错误提示，可以后续改为更好的UI
        alert(`错误: ${message}`);
    }

    // ========== 新增功能：批量操作和单文件删除 ==========

    /**
     * 单文件删除
     */
    async deleteFile(fileId, fileName) {
        // 二次确认
        const confirmed = confirm(`确定要删除文件 "${fileName}" 吗？\n\n此操作不可撤销！`);
        if (!confirmed) {
            return;
        }

        try {
            const response = await this.apiCall(`/files/${fileId}`, {
                method: 'DELETE'
            });

            if (!response || !response.ok) {
                throw new Error('删除文件失败');
            }

            const data = await response.json();
            if (data.code === 200) {
                alert('文件删除成功');
                // 刷新文件列表
                await this.loadFiles();
            } else {
                throw new Error(data.message || '删除文件失败');
            }
        } catch (error) {
            console.error('Delete file error:', error);
            this.showError(`删除文件失败: ${error.message}`);
        }
    }

    /**
     * 更新批量操作工具栏
     */
    updateBatchActionsBar() {
        const batchActionsBar = document.getElementById('batch-actions-bar');
        const selectedCount = document.getElementById('selected-count');
        const selectAllCheckbox = document.getElementById('select-all-checkbox');

        if (this.selectedFileIds.size > 0) {
            batchActionsBar.style.display = 'flex';
            selectedCount.textContent = this.selectedFileIds.size;
        } else {
            batchActionsBar.style.display = 'none';
        }

        // 更新全选复选框状态
        if (selectAllCheckbox) {
            const currentPageFileIds = this.files.map(f => f.fileId);
            const allCurrentPageSelected = currentPageFileIds.length > 0 &&
                currentPageFileIds.every(id => this.selectedFileIds.has(id));
            selectAllCheckbox.checked = allCurrentPageSelected;
            selectAllCheckbox.indeterminate =
                this.selectedFileIds.size > 0 && !allCurrentPageSelected;
        }
    }

    /**
     * 全选/取消全选
     */
    toggleSelectAll(checked) {
        if (checked) {
            // 全选当前页的所有文件
            this.files.forEach(file => {
                this.selectedFileIds.add(file.fileId);
            });
        } else {
            // 取消选择当前页的所有文件
            this.files.forEach(file => {
                this.selectedFileIds.delete(file.fileId);
            });
        }

        // 重新渲染以更新复选框状态
        this.renderFiles();
    }

    /**
     * 清除所有选择
     */
    clearSelection() {
        this.selectedFileIds.clear();
        this.renderFiles();
    }

    /**
     * 批量删除文件
     */
    async batchDeleteFiles() {
        const selectedCount = this.selectedFileIds.size;

        if (selectedCount === 0) {
            alert('请先选择要删除的文件');
            return;
        }

        // 检查是否超过限制
        if (selectedCount > 30) {
            alert(`一次最多只能删除30个文件，您选择了${selectedCount}个文件`);
            return;
        }

        // 二次确认
        const fileNames = this.files
            .filter(f => this.selectedFileIds.has(f.fileId))
            .map(f => f.fileName)
            .slice(0, 5);

        const displayNames = fileNames.join('\n');
        const moreCount = selectedCount > 5 ? `\n... 还有 ${selectedCount - 5} 个文件` : '';

        const confirmed = confirm(
            `确定要删除以下 ${selectedCount} 个文件吗？\n\n${displayNames}${moreCount}\n\n此操作不可撤销！`
        );

        if (!confirmed) {
            return;
        }

        try {
            const fileIds = Array.from(this.selectedFileIds);

            const response = await this.apiCall('/files/batch-delete', {
                method: 'POST',
                body: JSON.stringify({ fileIds })
            });

            if (!response || !response.ok) {
                throw new Error('批量删除失败');
            }

            const data = await response.json();
            if (data.code === 200) {
                const { deleted, failed } = data.data;
                alert(`批量删除完成！\n成功：${deleted} 个\n失败：${failed} 个`);

                // 清除选择并刷新列表
                this.clearSelection();
                await this.loadFiles();
            } else {
                throw new Error(data.message || '批量删除失败');
            }
        } catch (error) {
            console.error('Batch delete error:', error);
            this.showError(`批量删除失败: ${error.message}`);
        }
    }

    /**
     * 批量下载文件
     */
    async batchDownloadFiles() {
        const selectedCount = this.selectedFileIds.size;

        if (selectedCount === 0) {
            alert('请先选择要下载的文件');
            return;
        }

        // 检查是否超过限制
        if (selectedCount > 30) {
            alert(`一次最多只能下载30个文件，您选择了${selectedCount}个文件`);
            return;
        }

        try {
            const fileIds = Array.from(this.selectedFileIds);

            // 显示loading提示
            const originalText = document.getElementById('batch-download-btn').innerHTML;
            document.getElementById('batch-download-btn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> 打包中...';
            document.getElementById('batch-download-btn').disabled = true;

            const response = await this.apiCall('/files/batch-download', {
                method: 'POST',
                body: JSON.stringify({ fileIds })
            });

            if (!response || !response.ok) {
                throw new Error('批量下载失败');
            }

            // 获取ZIP文件的blob
            const blob = await response.blob();

            // 从响应头获取文件名
            const contentDisposition = response.headers.get('Content-Disposition');
            let filename = `openring_files_${new Date().getTime()}.zip`;
            if (contentDisposition) {
                const match = contentDisposition.match(/filename="(.+)"/);
                if (match) filename = match[1];
            }

            // 创建下载链接
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            link.style.display = 'none';

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // 释放blob URL
            window.URL.revokeObjectURL(url);

            alert(`成功打包 ${selectedCount} 个文件！`);

            // 恢复按钮状态
            document.getElementById('batch-download-btn').innerHTML = originalText;
            document.getElementById('batch-download-btn').disabled = false;

        } catch (error) {
            console.error('Batch download error:', error);
            this.showError(`批量下载失败: ${error.message}`);

            // 恢复按钮状态
            const btn = document.getElementById('batch-download-btn');
            if (btn) {
                btn.innerHTML = '<i class="fas fa-download"></i> <span>批量下载</span>';
                btn.disabled = false;
            }
        }
    }
}


// 初始化应用
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new OpenRingApp();
});