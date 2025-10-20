/**
 * OpenRing Cloud Sync - Internationalization Module
 * 多语言支持模块
 */

const translations = {
    'zh-CN': {
        // Navigation
        'nav.devices': '设备管理',
        'nav.files': '文件管理',
        'nav.visualization': '数据可视化',

        // Page titles
        'page.devices.title': '设备管理',
        'page.files.title': '文件管理',
        'page.visualization.title': '数据可视化',

        // Device management
        'devices.refresh': '刷新',
        'devices.total': '设备总数',
        'devices.online': '在线设备',
        'devices.files': '文件总数',
        'devices.storage': '存储大小',
        'devices.loading': '加载中...',
        'devices.empty.title': '暂无设备',
        'devices.empty.desc': '还没有设备注册到系统中',
        'devices.status.online': '在线',
        'devices.status.offline': '离线',
        'devices.info.files': '文件数量',
        'devices.info.storage': '存储大小',
        'devices.info.id': '设备ID',
        'devices.info.user': '用户ID',
        'devices.info.lastseen': '最后上线',
        'devices.info.created': '注册时间',
        'devices.info.unset': '未设置',

        // Device card labels
        'devices.card.filecount': '文件数量',
        'devices.card.storagesize': '存储大小',
        'devices.card.deviceid': '设备ID',
        'devices.card.userid': '用户ID',
        'devices.card.lastseen': '最后上线',
        'devices.card.created': '注册时间',

        // File management
        'files.filter.alldevices': '所有设备',
        'files.refresh': '刷新',
        'files.table.filename': '文件名',
        'files.table.user': '用户',
        'files.table.device': '设备',
        'files.table.filesize': '文件大小',
        'files.table.recordtime': '记录时间',
        'files.table.uploadtime': '上传时间',
        'files.table.actions': '操作',
        'files.action.download': '下载',
        'files.action.delete': '删除',
        'files.action.visualize': '可视化',
        'files.empty.title': '暂无文件数据',
        'files.user.unknown': '未知用户',
        'files.loading': '加载中...',

        // Batch operations
        'files.batch.selected': '已选择',
        'files.batch.files': '个文件',
        'files.batch.download': '批量下载',
        'files.batch.delete': '批量删除',
        'files.batch.clear': '取消选择',

        // Data visualization
        'visualization.select.placeholder': '选择文件进行可视化',
        'visualization.load': '加载数据',
        'visualization.fileinfo.title': '文件信息',
        'visualization.control.title': '数据控制',
        'visualization.control.timerange': '时间范围',
        'visualization.control.zoom': '缩放级别',
        'visualization.control.reset': '重置缩放',
        'visualization.control.play': '播放',
        'visualization.control.pause': '暂停',
        'visualization.empty.title': '选择文件开始可视化',
        'visualization.empty.desc': '从上方下拉菜单选择要分析的数据文件',
        'visualization.loading': '正在解析数据文件...',
        'visualization.info.filename': '文件名',
        'visualization.info.filesize': '文件大小',
        'visualization.info.samples': '数据点数',
        'visualization.info.samplerate': '采样率',
        'visualization.info.duration': '时长',
        'visualization.info.channels': '通道数',
        'visualization.info.loaded': '已加载点数',

        // Common
        'common.loading': '加载中...',
        'common.unknown': '未知',
        'common.error': '错误',
        'common.success': '成功',
        'common.unset': '未设置'
    },

    'en': {
        // Navigation
        'nav.devices': 'Device Management',
        'nav.files': 'File Management',
        'nav.visualization': 'Data Visualization',

        // Page titles
        'page.devices.title': 'Device Management',
        'page.files.title': 'File Management',
        'page.visualization.title': 'Data Visualization',

        // Device management
        'devices.refresh': 'Refresh',
        'devices.total': 'Total Devices',
        'devices.online': 'Online Devices',
        'devices.files': 'Total Files',
        'devices.storage': 'Storage Size',
        'devices.loading': 'Loading...',
        'devices.empty.title': 'No Devices',
        'devices.empty.desc': 'No devices have been registered in the system',
        'devices.status.online': 'Online',
        'devices.status.offline': 'Offline',
        'devices.info.files': 'File Count',
        'devices.info.storage': 'Storage Size',
        'devices.info.id': 'Device ID',
        'devices.info.user': 'User ID',
        'devices.info.lastseen': 'Last Seen',
        'devices.info.created': 'Created',
        'devices.info.unset': 'Unset',

        // Device card labels
        'devices.card.filecount': 'File Count',
        'devices.card.storagesize': 'Storage Size',
        'devices.card.deviceid': 'Device ID',
        'devices.card.userid': 'User ID',
        'devices.card.lastseen': 'Last Seen',
        'devices.card.created': 'Created',

        // File management
        'files.filter.alldevices': 'All Devices',
        'files.refresh': 'Refresh',
        'files.table.filename': 'Filename',
        'files.table.user': 'User',
        'files.table.device': 'Device',
        'files.table.filesize': 'File Size',
        'files.table.recordtime': 'Record Time',
        'files.table.uploadtime': 'Upload Time',
        'files.table.actions': 'Actions',
        'files.action.download': 'Download',
        'files.action.delete': 'Delete',
        'files.action.visualize': 'Visualize',
        'files.empty.title': 'No Files',
        'files.user.unknown': 'Unknown User',
        'files.loading': 'Loading...',

        // Batch operations
        'files.batch.selected': 'Selected',
        'files.batch.files': 'file(s)',
        'files.batch.download': 'Batch Download',
        'files.batch.delete': 'Batch Delete',
        'files.batch.clear': 'Clear Selection',

        // Data visualization
        'visualization.select.placeholder': 'Select file for visualization',
        'visualization.load': 'Load Data',
        'visualization.fileinfo.title': 'File Information',
        'visualization.control.title': 'Data Control',
        'visualization.control.timerange': 'Time Range',
        'visualization.control.zoom': 'Zoom Level',
        'visualization.control.reset': 'Reset Zoom',
        'visualization.control.play': 'Play',
        'visualization.control.pause': 'Pause',
        'visualization.empty.title': 'Select a file to start visualization',
        'visualization.empty.desc': 'Choose a data file from the dropdown menu above',
        'visualization.loading': 'Parsing data file...',
        'visualization.info.filename': 'Filename',
        'visualization.info.filesize': 'File Size',
        'visualization.info.samples': 'Data Points',
        'visualization.info.samplerate': 'Sample Rate',
        'visualization.info.duration': 'Duration',
        'visualization.info.channels': 'Channels',
        'visualization.info.loaded': 'Loaded Points',

        // Common
        'common.loading': 'Loading...',
        'common.unknown': 'Unknown',
        'common.error': 'Error',
        'common.success': 'Success',
        'common.unset': 'Unset'
    }
};

class I18n {
    constructor() {
        this.currentLanguage = localStorage.getItem('language') || 'zh-CN';
        this.init();
    }

    init() {
        this.updateLanguageButton();
        this.translatePage();
        this.setupLanguageToggle();
    }

    setupLanguageToggle() {
        const langBtn = document.getElementById('language-toggle');
        if (langBtn) {
            langBtn.addEventListener('click', () => {
                const newLang = this.currentLanguage === 'zh-CN' ? 'en' : 'zh-CN';
                this.setLanguage(newLang);
            });
        }
    }

    t(key) {
        return translations[this.currentLanguage][key] || key;
    }

    setLanguage(lang) {
        this.currentLanguage = lang;
        localStorage.setItem('language', lang);
        this.updateLanguageButton();
        this.translatePage();

        // 重新渲染动态内容
        this.updateDynamicContent();

        // 触发语言变化事件
        document.dispatchEvent(new CustomEvent('languageChanged', { detail: lang }));
    }

    updateLanguageButton() {
        const langBtn = document.getElementById('language-toggle');
        if (langBtn) {
            langBtn.textContent = this.currentLanguage === 'zh-CN' ? 'EN' : '中文';
        }
    }

    translatePage() {
        // 翻译所有带有 data-i18n 属性的元素
        document.querySelectorAll('[data-i18n]').forEach(element => {
            const key = element.getAttribute('data-i18n');
            const translation = this.t(key);

            if (element.tagName === 'INPUT' && (element.type === 'button' || element.type === 'submit')) {
                element.value = translation;
            } else if (element.tagName === 'INPUT' && element.type === 'text') {
                element.placeholder = translation;
            } else if (element.tagName === 'OPTION') {
                element.textContent = translation;
            } else {
                element.textContent = translation;
            }
        });

        // 特殊处理页面标题
        const pageTitle = document.querySelector('title');
        if (pageTitle) {
            pageTitle.textContent = 'OpenRing Cloud Sync';
        }

        // 特殊处理可视化控制按钮
        const resetBtn = document.getElementById('reset-zoom-btn');
        if (resetBtn) {
            resetBtn.innerHTML = '<i class="fas fa-search-minus"></i> ' + this.t('visualization.control.reset');
        }

        const playBtn = document.getElementById('play-pause-btn');
        if (playBtn && window.app && window.app.visualization) {
            const isPlaying = window.app.visualization.isPlaying;
            if (isPlaying) {
                playBtn.innerHTML = '<i class="fas fa-pause"></i> ' + this.t('visualization.control.pause');
            } else {
                playBtn.innerHTML = '<i class="fas fa-play"></i> ' + this.t('visualization.control.play');
            }
        }
    }

    updateDynamicContent() {
        // 重新渲染设备卡片
        if (window.app && window.app.devices && window.app.devices.length > 0) {
            try {
                window.app.renderDevices();
            } catch (error) {
                console.warn('Failed to re-render devices:', error);
            }
        }

        // 重新渲染文件表格
        if (window.app && window.app.files && window.app.files.length > 0) {
            try {
                window.app.renderFiles();
            } catch (error) {
                console.warn('Failed to re-render files:', error);
            }
        }

        // 直接更新现有的设备卡片文字（作为备用方案）
        this.updateExistingDeviceCards();
    }

    updateExistingDeviceCards() {
        // 更新设备状态文字
        document.querySelectorAll('.device-status.online').forEach(element => {
            element.textContent = this.t('devices.status.online');
        });
        document.querySelectorAll('.device-status.offline').forEach(element => {
            element.textContent = this.t('devices.status.offline');
        });

        // 更新设备信息标签
        document.querySelectorAll('.device-info-label').forEach((element, index) => {
            if (index % 2 === 0) {
                element.textContent = this.t('devices.card.filecount');
            } else {
                element.textContent = this.t('devices.card.storagesize');
            }
        });

        // 更新设备元数据标签
        document.querySelectorAll('.device-meta > div').forEach(element => {
            const text = element.innerHTML;
            if (text.includes('设备ID') || text.includes('Device ID')) {
                element.innerHTML = text.replace(/(设备ID|Device ID):/, `<strong>${this.t('devices.card.deviceid')}:</strong>`);
            } else if (text.includes('用户ID') || text.includes('User ID')) {
                element.innerHTML = text.replace(/(用户ID|User ID):/, `<strong>${this.t('devices.card.userid')}:</strong>`);
            } else if (text.includes('最后上线') || text.includes('Last Seen')) {
                element.innerHTML = text.replace(/(最后上线|Last Seen):/, `<strong>${this.t('devices.card.lastseen')}:</strong>`);
            } else if (text.includes('注册时间') || text.includes('Created')) {
                element.innerHTML = text.replace(/(注册时间|Created):/, `<strong>${this.t('devices.card.created')}:</strong>`);
            }
            // 更新"未设置"文字
            if (text.includes('未设置') || text.includes('Unset')) {
                element.innerHTML = element.innerHTML.replace(/(未设置|Unset)/, this.t('devices.info.unset'));
            }
        });
    }
}

// 全局 i18n 实例
window.i18n = new I18n();