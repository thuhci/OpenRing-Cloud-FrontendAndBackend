# OpenRing Client User Guide

OpenRing is a data collection software designed for smart rings, supporting both online and offline measurement modes. It can store collected data locally on the client device and synchronize with the cloud backend. Below is a guide on how to use the OpenRing client.

## 1. Connect Ring

(1) After downloading and installing the client on your mobile device, you first need to grant necessary permissions to the client, including permissions to scan nearby devices (to support Bluetooth connection with the ring) and access all files (to support data storage).

(2) Open the client, click the Scan Ring button on the DashBoard page to enter the settings page, click Start Scanning to start scanning for ring devices, and select the target ring after seeing its Mac address.

(3) After selection, click the Back button in the upper left corner to return to the DashBoard page, click the Connect button, and wait until the status changes to connected to complete the connection.

## 2. Measure Data

OpenRing data measurement is divided into online measurement and offline measurement based on data storage location. The operation methods for both modes are introduced below.

### Online Measurement

(0) After connecting the ring and before starting measurement, it is recommended to synchronize the time by clicking the Update Time button on the Dashboard page.

(1) Select Logs at the bottom of the page, click the Start Recording button to start recording measurement data.

(2) Select Online at the bottom of the page, set the measurement time (in seconds), click the Start Measurement button to start measurement (after starting measurement, you can see real-time waveform charts of measurement data below). The measurement will automatically stop after the set duration, or you can manually stop it by clicking Stop.

(3) After the measurement ends, select Logs and click the Stop Recording button to stop recording. The measurement data will be stored as txt files in the /Documents/Sample/RingLog directory on the mobile device.

### Offline Measurement

(0) Similarly, after connecting the ring and before starting measurement, it is recommended to synchronize the time by clicking the Update Time button on the Dashboard page.

(1) Select Offline at the bottom of the page, set the Total Exercise Duration and ExerCise Segment Duration, then click Start Exercise. Wait for the set duration or manually end the measurement. The measurement data will be stored as bin files locally on the ring.

(2) To synchronize data files from the ring to the mobile device, click the Get File List button on the Offline page. The client will display the data files on the ring. You can select some files and click Download Selected to synchronize selected files, or click Download All to synchronize all files. After synchronization, the files will be stored as bin files in the /Documents/Sample/RingLog/BatchDownloads folder on the mobile device.

(3) To avoid repeatedly synchronizing the same files, you can click Format File System to format the ring storage space after ensuring all current required data files have been synchronized.

## 3. Cloud Synchronization

(1) Click Scan Ring to enter the settings page. First, check Enable Cloud Sync in the Cloud Sync Settings page, then enter the cloud sync server address in the Server Address text box (http://your server IP:3000/api or https://your domain/api, our provided service address is http:47.84.119.143:3000/api). After entering, you can click Test Connection to test the service connectivity.

(2) After measuring data, if you want to synchronize data to the cloud, first enter the name and additional information (description of health status) corresponding to the ring data in the User Information section on the Dashboard page, and click Save User Info to save (used to associate ring data with users).

(3) Click the Scan Ring button to enter the settings page. In the Sync Options section, you can choose to synchronize online data/offline data/all data. The cloud program has built-in deduplication logic (if this is the first time the client performs cloud synchronization, a login/registration page will pop up, requiring registration and login before synchronization operations can be performed. To switch accounts, you can log out and try to synchronize data again to re-login).

(4) After synchronizing data, you can enter http:47.84.119.143:3000/login.html in a browser to enter the cloud service login page. After entering your account and password, you can jump to view the data uploaded by this account and corresponding waveform charts (you can also replace it with your own deployed service address).

**(Important: Data files only store time points and data points without storing corresponding user information and ring device MAC address. Therefore, they rely on the user information edited in the client and the connected ring device. To avoid data mismatching with user information and device information, it is best to synchronize data to the cloud in a timely manner after measuring data from the same user and device, rather than batch cloud synchronizing multiple data files from different users and devices.)**
