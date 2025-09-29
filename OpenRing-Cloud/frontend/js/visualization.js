/**
 * OpenRing Cloud Sync - Data Visualization Module
 * 基于OpenRing项目设计风格的多通道波形可视化
 */

class DataVisualization {
    constructor(app) {
        this.app = app;
        this.currentFile = null;
        this.currentData = null;
        this.charts = [];
        this.isPlaying = false;
        this.playbackIndex = 0;
        this.playbackTimer = null;
        this.windowSize = 1000; // 显示的数据点数量
        this.playbackSpeed = 50; // 播放速度 (ms)

        this.init();
    }

    init() {
        // 延迟初始化，确保DOM已完全加载
        setTimeout(() => {
            this.setupEventListeners();
            this.populateFileSelector();
            this.initializeButtonTexts();
        }, 100);
    }

    initializeButtonTexts() {
        // 初始化重置按钮文本
        const resetBtn = document.getElementById('reset-zoom-btn');
        if (resetBtn) {
            resetBtn.innerHTML = '<i class="fas fa-search-minus"></i> ' + (window.i18n ? window.i18n.t('visualization.control.reset') : 'Reset Zoom');
        }

        // 初始化播放按钮文本
        const playBtn = document.getElementById('play-pause-btn');
        if (playBtn) {
            playBtn.innerHTML = '<i class="fas fa-play"></i> ' + (window.i18n ? window.i18n.t('visualization.control.play') : 'Play');
        }
    }

    setupEventListeners() {
        // 文件选择器变化
        const fileSelector = document.getElementById('file-selector');
        if (fileSelector) {
            fileSelector.addEventListener('change', (e) => {
                const fileId = e.target.value;
                const loadBtn = document.getElementById('load-visualization-btn');
                if (loadBtn) {
                    loadBtn.disabled = !fileId;
                }
            });
        }

        // 时间范围滑块
        const timeRange = document.getElementById('time-range');
        if (timeRange) {
            timeRange.addEventListener('input', (e) => {
                if (this.currentData) {
                    this.updateTimeRange(parseInt(e.target.value));
                }
            });
        }

        // 缩放级别滑块
        const zoomLevel = document.getElementById('zoom-level');
        if (zoomLevel) {
            zoomLevel.addEventListener('input', (e) => {
                if (this.currentData) {
                    this.updateZoomLevel(parseInt(e.target.value));
                }
            });
        }
    }

    async populateFileSelector() {
        try {
            const response = await this.app.makeRequest('/files?limit=100');
            const files = response.data.files || [];

            const selector = document.getElementById('file-selector');
            selector.innerHTML = '<option value="">选择文件进行可视化</option>';

            files.forEach(file => {
                const option = document.createElement('option');
                option.value = file.fileId;
                option.textContent = `${file.fileName} (${file.dataTypeDesc})`;
                selector.appendChild(option);
            });

        } catch (error) {
            console.error('Failed to load files for visualization:', error);
        }
    }

    async loadVisualization() {
        const fileId = document.getElementById('file-selector').value;
        if (!fileId) return;

        // 检查Chart.js是否已加载
        if (typeof Chart === 'undefined') {
            console.error('Chart.js is not loaded');
            this.app.showError('图表库未加载，请刷新页面重试');
            return;
        }

        try {
            this.showLoading();

            // 获取解析数据
            console.log('Requesting data for file:', fileId);
            const response = await this.app.makeRequest(`/visualization/parse/${fileId}?length=5000`);
            console.log('Response received:', response);

            this.currentFile = response.data.fileInfo;
            this.currentData = response.data.visualization;
            console.log('Data set:', this.currentFile, this.currentData);

            console.log('Displaying file info...');
            this.displayFileInfo();

            console.log('Setting up control panel...');
            this.setupControlPanel();

            console.log('Creating charts...');
            this.createCharts();

            console.log('Showing visualization content...');
            this.showVisualizationContent();

        } catch (error) {
            console.error('Visualization loading failed:', error);
            this.app.showError('数据可视化加载失败');
        } finally {
            this.hideLoading();
        }
    }

    displayFileInfo() {
        const content = document.getElementById('file-info-content');
        const fileInfo = this.currentFile;
        const data = this.currentData;

        content.innerHTML = `
            <div class="file-info-grid">
                <div class="file-info-item">
                    <div class="file-info-value filename-display" title="${this.app.escapeHtml(fileInfo.fileName)}">${this.app.escapeHtml(fileInfo.fileName)}</div>
                    <div class="file-info-label" data-i18n="visualization.info.filename">文件名</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${this.app.formatFileSize(fileInfo.fileSize)}</div>
                    <div class="file-info-label" data-i18n="visualization.info.filesize">文件大小</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${(data.totalSamples || 0).toLocaleString()}</div>
                    <div class="file-info-label" data-i18n="visualization.info.samples">数据点数</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${(data.metadata && data.metadata.sampleRate) || 'N/A'} Hz</div>
                    <div class="file-info-label" data-i18n="visualization.info.samplerate">采样率</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${(data.metadata && data.metadata.duration) ? data.metadata.duration.toFixed(1) : 'N/A'}s</div>
                    <div class="file-info-label" data-i18n="visualization.info.duration">时长</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${(data.channels && data.channels.length) || 0}</div>
                    <div class="file-info-label" data-i18n="visualization.info.channels">通道数</div>
                </div>
                <div class="file-info-item">
                    <div class="file-info-value">${(data.actualLength || 0).toLocaleString()}</div>
                    <div class="file-info-label" data-i18n="visualization.info.loaded">已加载点数</div>
                </div>
            </div>
        `;

        // 重新翻译新添加的元素
        if (window.i18n) {
            window.i18n.translatePage();
        }
    }

    setupControlPanel() {
        const timeRange = document.getElementById('time-range');
        const zoomLevel = document.getElementById('zoom-level');

        // 设置时间范围滑块
        const maxTime = Math.max(0, this.currentData.actualLength - this.windowSize);
        timeRange.max = maxTime;
        timeRange.value = 0;

        // 重置缩放
        zoomLevel.value = 1;

        this.updateTimeRangeDisplay();
        this.updateZoomDisplay();
    }

    createCharts() {
        const container = document.getElementById('charts-container');
        container.innerHTML = '';

        // 创建图表网格容器
        const chartsGrid = document.createElement('div');
        chartsGrid.className = 'charts-grid';
        container.appendChild(chartsGrid);

        // 为每个通道创建图表
        this.charts = [];
        this.currentData.channels.forEach((channel, index) => {
            const chartCard = this.createChartCard(channel, index);
            chartsGrid.appendChild(chartCard);
        });
    }

    createChartCard(channel, index) {
        const card = document.createElement('div');
        card.className = 'chart-card';

        card.innerHTML = `
            <div class="chart-header">
                <div class="channel-label">
                    <div class="channel-color" style="background-color: ${channel.color}"></div>
                    ${this.app.escapeHtml(channel.name)}
                </div>
                <div class="channel-unit">${channel.unit}</div>
            </div>
            <div class="chart-container">
                <canvas id="chart-${index}"></canvas>
            </div>
        `;

        // 创建Chart.js图表
        setTimeout(() => {
            const canvas = card.querySelector(`#chart-${index}`);
            const chart = this.createChart(canvas, channel, index);
            this.charts.push(chart);
        }, 100);

        return card;
    }

    createChart(canvas, channel, index) {
        const ctx = canvas.getContext('2d');

        // 准备初始数据
        const displayData = this.getDisplayData(channel, 0, this.windowSize);

        if (typeof Chart === 'undefined') {
            console.error('Chart.js is not loaded');
            return null;
        }

        const chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: displayData.map(point => point.timestamp.toFixed(2)),
                datasets: [{
                    label: channel.name,
                    data: displayData.map(point => point.value),
                    borderColor: channel.color,
                    backgroundColor: this.addAlpha(channel.color, 0.1),
                    borderWidth: 1.5,
                    fill: false,
                    tension: 0.1,
                    pointRadius: 0,
                    pointHoverRadius: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: 'index'
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0,0,0,0.8)',
                        titleColor: 'white',
                        bodyColor: 'white',
                        borderColor: channel.color,
                        borderWidth: 1,
                        displayColors: false,
                        callbacks: {
                            title: (context) => `时间: ${context[0].label}s`,
                            label: (context) => `${channel.name}: ${context.parsed.y} ${channel.unit}`
                        }
                    }
                },
                scales: {
                    x: {
                        display: true,
                        title: {
                            display: true,
                            text: '时间 (s)',
                            color: '#64748b'
                        },
                        grid: {
                            color: 'rgba(100, 116, 139, 0.1)'
                        },
                        ticks: {
                            color: '#64748b',
                            maxTicksLimit: 8
                        }
                    },
                    y: {
                        display: true,
                        title: {
                            display: true,
                            text: channel.unit,
                            color: '#64748b'
                        },
                        grid: {
                            color: 'rgba(100, 116, 139, 0.1)'
                        },
                        ticks: {
                            color: '#64748b',
                            maxTicksLimit: 6
                        }
                    }
                },
                animation: {
                    duration: 0 // 关闭动画以提高性能
                }
            }
        });

        return chart;
    }

    getDisplayData(channel, startIndex, count) {
        const endIndex = Math.min(startIndex + count, channel.data.length);
        return channel.data.slice(startIndex, endIndex);
    }

    updateTimeRange(value) {
        this.playbackIndex = value;
        this.updateCharts();
        this.updateTimeRangeDisplay();
    }

    updateZoomLevel(level) {
        this.windowSize = Math.floor(1000 / level);
        this.updateCharts();
        this.updateZoomDisplay();

        // 更新时间范围滑块的最大值
        const timeRange = document.getElementById('time-range');
        const maxTime = Math.max(0, this.currentData.actualLength - this.windowSize);
        timeRange.max = maxTime;

        if (parseInt(timeRange.value) > maxTime) {
            timeRange.value = maxTime;
            this.playbackIndex = maxTime;
        }
    }

    updateCharts() {
        if (!this.charts || !this.currentData) return;

        this.charts.forEach((chart, index) => {
            const channel = this.currentData.channels[index];
            const displayData = this.getDisplayData(channel, this.playbackIndex, this.windowSize);

            chart.data.labels = displayData.map(point => point.timestamp.toFixed(2));
            chart.data.datasets[0].data = displayData.map(point => point.value);
            chart.update('none'); // 更新但不播放动画
        });
    }

    updateTimeRangeDisplay() {
        const startTime = this.playbackIndex / this.currentData.metadata.sampleRate;
        const endTime = (this.playbackIndex + this.windowSize) / this.currentData.metadata.sampleRate;
        document.getElementById('time-range-display').textContent =
            `${startTime.toFixed(1)}s - ${endTime.toFixed(1)}s`;
    }

    updateZoomDisplay() {
        const zoomLevel = document.getElementById('zoom-level').value;
        document.getElementById('zoom-display').textContent = `${zoomLevel}x`;
    }

    resetZoom() {
        document.getElementById('zoom-level').value = 1;
        document.getElementById('time-range').value = 0;
        this.updateZoomLevel(1);
        this.updateTimeRange(0);
    }

    togglePlayPause() {
        const btn = document.getElementById('play-pause-btn');

        if (this.isPlaying) {
            this.stopPlayback();
            btn.innerHTML = '<i class="fas fa-play"></i> ' + (window.i18n ? window.i18n.t('visualization.control.play') : 'Play');
        } else {
            this.startPlayback();
            btn.innerHTML = '<i class="fas fa-pause"></i> ' + (window.i18n ? window.i18n.t('visualization.control.pause') : 'Pause');
        }

        this.isPlaying = !this.isPlaying;
    }

    startPlayback() {
        if (!this.currentData) return;

        this.playbackTimer = setInterval(() => {
            const timeRange = document.getElementById('time-range');
            const maxTime = parseInt(timeRange.max);

            if (this.playbackIndex >= maxTime) {
                this.playbackIndex = 0;
            } else {
                // 更流畅的播放：每100ms前进25个数据点（1秒真实数据）
                // 实现1:3播放比例，每100ms播放约0.33秒真实时间
                const sampleRate = this.currentData.metadata.sampleRate || 25;
                const stepSize = Math.floor(sampleRate / 3); // 约8个数据点，对应0.33秒
                this.playbackIndex += stepSize;
            }

            timeRange.value = this.playbackIndex;
            this.updateTimeRange(this.playbackIndex);

        }, 100); // 每100ms更新一次，更流畅
    }

    stopPlayback() {
        if (this.playbackTimer) {
            clearInterval(this.playbackTimer);
            this.playbackTimer = null;
        }
    }

    addAlpha(color, alpha) {
        // 将hex颜色转换为rgba
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    showVisualizationContent() {
        document.getElementById('visualization-empty').style.display = 'none';
        document.getElementById('file-info-card').style.display = 'block';
        document.getElementById('control-panel').style.display = 'block';
        document.getElementById('charts-container').style.display = 'block';
    }

    showLoading() {
        document.getElementById('visualization-loading').style.display = 'flex';
        document.getElementById('visualization-empty').style.display = 'none';
    }

    hideLoading() {
        document.getElementById('visualization-loading').style.display = 'none';
    }

    // 从文件管理页面调用的可视化方法
    visualizeFile(fileId, fileName) {
        // 切换到可视化页面
        this.app.switchPage('visualization');

        // 选择文件
        const selector = document.getElementById('file-selector');
        selector.value = fileId;
        document.getElementById('load-visualization-btn').disabled = false;

        // 自动加载
        setTimeout(() => {
            this.loadVisualization();
        }, 100);
    }

    // 清理资源
    destroy() {
        this.stopPlayback();

        if (this.charts) {
            this.charts.forEach(chart => chart.destroy());
            this.charts = [];
        }
    }
}

// DataVisualization will be initialized by app.js