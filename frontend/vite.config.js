import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiBase = env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1';
  const brandName = env.NEXT_PUBLIC_BRAND_NAME || 'CoDesk';
  const brandProductName = env.NEXT_PUBLIC_BRAND_PRODUCT_NAME || 'CoDesk';
  const brandTagline = env.NEXT_PUBLIC_BRAND_TAGLINE || 'Your entire business, in one place.';
  const companyName = env.NEXT_PUBLIC_COMPANY_NAME || 'CoDesk';

  return {
    plugins: [react(), tailwindcss()],
    base: './',
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
        'lucide-react',
        'recharts',
        'date-fns',
        'axios',
        'swr',
        'zustand',
        'clsx',
        'tailwind-merge',
        '@tanstack/react-table',
        'sonner',
        'gsap',
        '@gsap/react',
      ],
    },
    esbuild: {
      loader: 'jsx',
      include: /src\/.*\.jsx?$/,
      exclude: [],
    },
    define: {
      'process.env': {
        NEXT_PUBLIC_API_BASE_URL: apiBase,
        NEXT_PUBLIC_BRAND_NAME: brandName,
        NEXT_PUBLIC_BRAND_PRODUCT_NAME: brandProductName,
        NEXT_PUBLIC_BRAND_TAGLINE: brandTagline,
        NEXT_PUBLIC_COMPANY_NAME: companyName,
      },
      'process.env.NEXT_PUBLIC_API_BASE_URL': JSON.stringify(apiBase),
      'process.env.NEXT_PUBLIC_BRAND_NAME': JSON.stringify(brandName),
      'process.env.NEXT_PUBLIC_BRAND_PRODUCT_NAME': JSON.stringify(brandProductName),
      'process.env.NEXT_PUBLIC_BRAND_TAGLINE': JSON.stringify(brandTagline),
      'process.env.NEXT_PUBLIC_COMPANY_NAME': JSON.stringify(companyName),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        'next/navigation': path.resolve(__dirname, './src/shims/next-navigation.js'),
        'next/link': path.resolve(__dirname, './src/shims/next-link.jsx'),
        'next/image': path.resolve(__dirname, './src/shims/next-image.jsx'),
        'next/dynamic': path.resolve(__dirname, './src/shims/next-dynamic.jsx'),
        'next-auth/react': path.resolve(__dirname, './src/shims/next-auth.jsx'),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 2000,
    },
  };
});
