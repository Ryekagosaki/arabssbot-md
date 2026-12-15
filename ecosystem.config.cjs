module.exports = {
  apps: [
    {
      name: "arabssbot-md",
      script: "src/index.js",
      instances: 1,
      autorestart: true,
      watch: false,
      node_args: "--expose-gc",
      max_memory_restart: "450M",
      restart_delay: 3000,
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
