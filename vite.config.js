import { defineConfig } from 'vite'

export default defineConfig({
    base: '/shift-planner/',
    root: '.',
    publicDir: 'public',
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: process.env.NODE_ENV !== 'production'
    },
    server: {
        port: 3000,
        open: true
    }
})