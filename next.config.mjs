const nextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/ar.html', destination: '/ar', permanent: true },
    ];
  },
};

export default nextConfig;
