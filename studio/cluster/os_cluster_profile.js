// main/cluster/os_cluster_profile.js
// Windows 10 va Windows 11 operatsion tizimlari farqlarini aniqlash va ular uchun alohida optimallashgan klaster profili

const os = require('os');
const fs = require('fs');
const path = require('path');

function detectWindowsVersionInfo() {
  const platform = process.platform;
  const rel = os.release(); // e.g. "10.0.19045" (Win10) or "10.0.22631" / "10.0.26100" (Win11)
  const parts = String(rel || '').split('.').map(n => parseInt(n, 10) || 0);
  const major = parts[0] || 0;
  const build = parts[2] || 0;

  if (platform !== 'win32') {
    return {
      osKey: 'linux',
      osLabel: `${platform} (${rel})`,
      isWindows: false,
      isWin11: false,
      isWin10: false,
      major,
      build
    };
  }

  const isWin11 = major > 10 || (major === 10 && build >= 22000);
  const isWin10 = !isWin11;
  return {
    osKey: isWin11 ? 'win11' : 'win10',
    osLabel: isWin11 ? `Windows 11 (Build ${build})` : `Windows 10 (Build ${build})`,
    isWindows: true,
    isWin11,
    isWin10,
    major,
    build
  };
}

function buildOsClusterProfile(forcedOsKey = null) {
  const detected = detectWindowsVersionInfo();
  const osKey = forcedOsKey || detected.osKey;
  const cpuCount = Math.max(1, (os.cpus() || []).length);

  if (osKey === 'win11') {
    // Windows 11 (Build >= 22000):
    // 1. EcoQoS / Efficiency Mode va Window Occlusion fon renderini sekinlashtirmasligi uchun maxsus Chromium bayroqlari
    // 2. Hybrid P+E yadroli protsessorlar (12/13/14-avlod Intel) uchun to'liq oqim (powerthrottling disable bilan)
    // 3. VBScript (.vbs) siz toza Win32 JobObject Host + Task Scheduler Priority=4
    return {
      ...detected,
      osKey: 'win11',
      profileName: 'Windows 11 Hybrid Performance Cluster Profile',
      installDir: 'C:\\Program Files\\VideoGeneratorCluster',
      disablePowerThrottling: true,
      taskSchedulerPriority: 4,
      enforceTls12: false,
      ffmpegThreads: 0,
      browserArgs: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--do-not-de-elevate',
        '--font-render-hinting=none',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=RendererCodeIntegrity,msEdgeStartupBoost,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,BackForwardCache'
      ]
    };
  }

  // Windows 10 (Build < 22000) yoki fallback:
  // 1. Eski Intel HD (Haswell/Skylake/KabyLake) GPU drayverlarida headless Chromium qulamasligi uchun xavfsiz software raster
  // 2. Tizim qotib qolmasligi uchun (cpuCount - 1) oqim cheklovi
  // 3. TLS 1.2 majburiy va Win10 Task Scheduler V1.4 mosligi
  return {
    ...detected,
    osKey: osKey === 'linux' ? 'linux' : 'win10',
    profileName: osKey === 'linux' ? 'Linux Headless Cluster Profile' : 'Windows 10 Safe Compatibility Cluster Profile',
    installDir: 'C:\\Program Files\\VideoGeneratorCluster',
    disablePowerThrottling: false,
    taskSchedulerPriority: 5,
    enforceTls12: true,
    ffmpegThreads: Math.max(2, cpuCount - 1),
    browserArgs: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-gpu-compositing',
      '--no-first-run',
      '--no-default-browser-check',
      '--font-render-hinting=none',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding'
    ]
  };
}

function getClusterOsProfile(baseDir = __dirname) {
  try {
    const profilePath = path.join(baseDir, 'cluster_os_profile.json');
    if (fs.existsSync(profilePath)) {
      const saved = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
      if (saved && saved.osKey) {
        return { ...buildOsClusterProfile(saved.osKey), ...saved };
      }
    }
  } catch (e) {}
  return buildOsClusterProfile();
}

module.exports = {
  detectWindowsVersionInfo,
  buildOsClusterProfile,
  getClusterOsProfile
};
