# OpenRing客户端操作指南

OpenRing是搭配指环的数据采集软件，支持在线测量和离线测量两种模式，并且可以将采集到的数据存储到客户端所在的设备本地以及与客户端配套的云端。下面介绍如何使用OpenRing客户端。

## 1. 连接指环

(1) 移动设备下载安装客户端后，首先要赋予客户端必要的权限，包括扫描周围的设备(以支持蓝牙连接指环)和访问所有文件(以支持数据存储)的权限。

(2) 打开客户端，在DashBoard页面点击Scan Ring按钮进入设置页面，点击Start Scanning开始扫描指环设备，看到目标指环的Mac的地址后选中即可。

(3) 选中后点击左上角Back按钮返回DashBoard页面，点击Connect按钮，待状态变为connected即连接成功

## 2. 测量数据

OpenRing测量数据根据数据存储位置的不同分为在线测量和离线测量两种，下面分别介绍两种方式的操作方法。

### 在线测量

(0) 连接指环后开始测量前最好先在Dashboard页面点击Update Time按钮同步一下时间

(1) 页面底部选择Logs，点击Start Recording按钮，开始记录测量数据

(2) 页面底部选择Online，设置测量时间(单位为秒)，点击Start Measurement按钮开始测量(开始测量后可在下方看到测量数据实时波形图)，测量设定时长后自动停止，也可点击Stop主动停止测量

(3) 测量结束后选择Logs，点击Stop Recording按钮停止记录，测量数据会以txt文件的形式存储在移动设备本地的/Documents/Sample/RingLog目录下

### 离线测量

(0) 同样连接指环后开始测量前最好先在Dashboard页面点击Update Time按钮同步一下时间

(1) 页面底部选择Offline，设定好总测量时长(Total Exercise Duration)和每段测量时长(ExerCise Segment Duration)后点击Start Exercise，等待设定时长或主动结束测量，测量数据会以bin文件的形式存储在指环本地

(2) 若想将指环内的数据文件同步到移动设备本地，则点击Offline页面内的Get File List按钮，客户端会显示指环内的数据文件，可选择部分文件后点击Download Selected按钮同步部分文件或点击Download All同步所有文件，同步后的文件将以bin文件的形式存储在移动设备本地的/Documents/Sample/RingLog/BatchDownloads文件夹中

(3) 若为了避免重复同步相同文件，可在确保当前所需数据文件均同步后点击Format File System格式化指环存储空间

## 3. 云端同步

(1) 点击Scan Ring进入设置页面，首先在Cloud Sync Settings页面勾选启用云端同步(Enable Cloud Sync)，随后在Server Address文本框输入云同步服务器地址(http://your server IP:3000/api 或 https://your domain/api, 我们提供的服务地址为http:47.84.119.143:3000/api),输入后可点击Test Connection测试服务连通性

(2) 测量数据后，若要将数据同步到云端，则首先在Dashboard页面的User Information部分输入指环数据对应的姓名和附加信息(对健康状况的描述)，点击Save User Info保存(用来将指环数据与使用者对应起来)

(3) 点击Scan Ring按钮进入设置页面，在Sync Options部分可选择同步在线数据/离线数据/所有数据，云端程序有内置的去重逻辑(若该客户端首次进行云端同步则会跳出登录注册页面，需要注册和登录后才能够进行同步操作，若要切换账号可以点击登出后再次尝试同步数据重新登录)

(4) 同步数据后，可在浏览器输入http:47.84.119.143:3000/login.html进入云端服务的登录页面，输入账号密码后可以跳转查看本账号上传的数据以及对应的波形图(也可以替换为你自行部署的服务地址)

**（重要：数据文件中仅存储时间点和数据点而不存储数据对应的用户信息和指环设备MAC地址，因此需要依赖客户端中编辑的用户信息和连接的指环设备，所以为了避免数据与用户信息和设备信息匹配不上，最好在同一用户同一设备测量数据后及时云同步数据，而不是不同用户不同设备的多个数据文件同一批进行云同步）**