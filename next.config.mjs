const nextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  outputFileTracingIncludes: { '/models/configuration.glb': ['./public/materials/*.jpg'] },
  async redirects() {
    return [
      { source: '/', has: [{ type: 'query', key: 'model' }], destination: '/studio', permanent: false },
      { source: '/index.html', destination: '/studio', permanent: true },
      { source: '/ar.html', destination: '/ar', permanent: true },
    ];
  },
};

export default nextConfig;
