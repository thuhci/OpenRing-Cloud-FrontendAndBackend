module.exports = {
    apps: [{
        name: 'openring-cloud',
        script: 'server.js',
        cwd: '/opt/openring-cloud/backend',
        instances: 1,
        exec_mode: 'fork',
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        error_file: '/opt/openring-cloud/logs/err.log',
        out_file: '/opt/openring-cloud/logs/out.log',
        log_file: '/opt/openring-cloud/logs/combined.log',
        time: true,
        env: {
            NODE_ENV: 'production'
        }
    }]
};
