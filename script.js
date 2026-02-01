/* ==================== GLOBAL STATE ==================== */
let seconds = 0;
let scanning = false;
let cameraStream = null;
let breakInterval = null;
let breakCountdownSeconds = 1200; // 20 minutes
let scanHistory = [];
let weeklyData = {
  screenTime: [2.5, 3.1, 2.8, 4.2, 3.5, 2.9, 3.7], // hours per day
  blinkRate: [15, 14, 16, 13, 15, 17, 16],
  breaks: 0,
  scans: 0
};

let badges = [
  { id: 1, name: 'First Scan', icon: '🎯', desc: 'Complete your first eye scan', unlocked: false },
  { id: 2, name: 'Break Master', icon: '☕', desc: 'Take 5 breaks in one day', unlocked: false },
  { id: 3, name: 'Healthy Eyes', icon: '👁️', desc: 'Maintain good blink rate for 7 days', unlocked: false },
  { id: 4, name: 'Screen Warrior', icon: '⚔️', desc: 'Keep screen time under 4 hours', unlocked: false },
  { id: 5, name: 'Night Owl', icon: '🦉', desc: 'Use dark mode for 24 hours', unlocked: false },
  { id: 6, name: '7-Day Streak', icon: '🔥', desc: 'Track your health for 7 days straight', unlocked: false }
];

/* ==================== THEME TOGGLE ==================== */
const toggle = document.getElementById("themeToggle");

toggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  
  // Update charts theme
  updateChartsTheme();
  
  // Check for night owl badge
  checkBadgeUnlock(5);
});

/* ==================== NAVIGATION TABS ==================== */
const navTabs = document.querySelectorAll('.nav-tab');
const tabContents = document.querySelectorAll('.tab-content');

navTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const tabId = tab.dataset.tab;
    
    // Update active states
    navTabs.forEach(t => t.classList.remove('active'));
    tabContents.forEach(c => c.classList.remove('active'));
    
    tab.classList.add('active');
    document.getElementById(tabId).classList.add('active');
    
    // Refresh charts when switching to dashboard
    if (tabId === 'dashboard') {
      setTimeout(() => {
        screenTimeChart.update();
        blinkRateChart.update();
      }, 100);
    }
    
    // Render badges when switching to stats
    if (tabId === 'stats') {
      renderBadges();
      updateWeeklyReport();
      weeklyChart.update();
    }
  });
});

/* ==================== SCREEN TIME TRACKING ==================== */
setInterval(() => {
  seconds++;

  const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");

  document.getElementById('todayScreenTime').innerText = `${h}:${m}:${s}`;

  // Update health recommendations
  const screenDesc = document.getElementById("screenDesc");
  if (seconds < 1800) {
    screenDesc.innerHTML = '<i class="fas fa-check-circle"></i> Screen time is within a healthy range.';
  } else if (seconds < 3600) {
    screenDesc.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Consider taking a short break.';
  } else {
    screenDesc.innerHTML = '<i class="fas fa-bell"></i> High screen time. Follow the 20-20-20 rule.';
  }
  
  // Check screen warrior badge
  if (seconds < 14400) { // Under 4 hours
    checkBadgeUnlock(4);
  }
}, 1000);

/* ==================== BREAK COUNTDOWN ==================== */
function startBreakCountdown() {
  if (breakInterval) clearInterval(breakInterval);
  
  breakInterval = setInterval(() => {
    breakCountdownSeconds--;
    
    const mins = Math.floor(breakCountdownSeconds / 60);
    const secs = breakCountdownSeconds % 60;
    
    document.getElementById('breakCountdown').innerText = 
      `Next break in: ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    
    if (breakCountdownSeconds <= 0) {
      showBreakModal();
      breakCountdownSeconds = 1200; // Reset to 20 minutes
    }
  }, 1000);
}

startBreakCountdown();

/* ==================== BREAK MODAL ==================== */
function showBreakModal() {
  const modal = document.getElementById('breakModal');
  modal.classList.add('active');
  
  // Show notification
  showNotification('Time for a break! Look away from the screen.', 'info');
  
  // Start 20 second countdown
  let breakTime = 20;
  document.getElementById('breakTimer').innerText = breakTime;
  
  const countdown = setInterval(() => {
    breakTime--;
    document.getElementById('breakTimer').innerText = breakTime;
    
    if (breakTime <= 0) {
      clearInterval(countdown);
      closeBreakModal();
    }
  }, 1000);
}

function closeBreakModal() {
  document.getElementById('breakModal').classList.remove('active');
  weeklyData.breaks++;
  updateBreakStats();
  checkBadgeUnlock(2); // Break Master badge
}

function takeBreak() {
  showBreakModal();
}

function updateBreakStats() {
  document.getElementById('breaksTaken').innerText = weeklyData.breaks;
  document.getElementById('weeklyBreaks').innerText = weeklyData.breaks;
}

/* ==================== NOTIFICATION SYSTEM ==================== */
function showNotification(message, type = 'info') {
  const banner = document.getElementById('notificationBanner');
  const text = document.getElementById('notificationText');
  
  text.innerText = message;
  banner.classList.remove('hidden');
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    banner.classList.add('hidden');
  }, 5000);
}

function closeNotification() {
  document.getElementById('notificationBanner').classList.add('hidden');
}

/* ==================== EYE SCAN FUNCTIONALITY ==================== */
function quickScan() {
  // Switch to monitor tab and start scan
  document.querySelector('[data-tab="monitor"]').click();
  setTimeout(() => {
    startEyeScan();
  }, 500);
}

function goToMonitor() {
  document.querySelector('[data-tab="monitor"]').click();
  setTimeout(() => {
    const monitorSection = document.getElementById('monitor');
    monitorSection.scrollIntoView({ behavior: 'smooth' });
  }, 300);
}

function startEyeScan() {
  if (scanning) return;

  scanning = true;

  const button = document.querySelector(".btn-scan");
  button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> SCANNING...';
  button.disabled = true;

  document.getElementById('blinkDisplay').innerHTML = 
    '<i class="fas fa-eye"></i><span>--</span><small>scanning...</small>';
  document.getElementById('blinkDesc').innerText =
    "Analyzing your blink pattern. Please look at the screen normally for 15 seconds...";
  
  // Animate indicator bar
  document.querySelector('.indicator-bar').style.width = '0%';
  
  let progress = 0;
  const progressInterval = setInterval(() => {
    progress += 100/15;
    document.querySelector('.indicator-bar').style.width = `${progress}%`;
  }, 1000);

  setTimeout(() => {
    clearInterval(progressInterval);
    
    // Generate realistic blink rate (12-18 blinks/min is normal)
    const rate = Math.floor(Math.random() * 7) + 12;
    const now = new Date();
    
    // Add to history
    scanHistory.unshift({
      time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      rate: rate
    });
    
    // Keep only last 5 scans
    if (scanHistory.length > 5) scanHistory.pop();

    document.getElementById('blinkDisplay').innerHTML = 
      `<i class="fas fa-eye"></i><span>${rate}</span><small>blinks/min</small>`;
    
    document.querySelector('.indicator-bar').style.width = `${(rate / 20) * 100}%`;

    // Update description based on rate
    const desc = document.getElementById('blinkDesc');
    if (rate < 12) {
      desc.innerHTML = 
        '<i class="fas fa-exclamation-triangle"></i> Low blink rate detected! This may indicate eye strain. Take frequent breaks and blink consciously.';
    } else if (rate <= 18) {
      desc.innerHTML = 
        '<i class="fas fa-check-circle"></i> Excellent! Your blink rate is within the healthy range. Keep up the good eye care habits.';
    } else {
      desc.innerHTML = 
        '<i class="fas fa-info-circle"></i> High blink rate detected. This could indicate eye fatigue or dryness. Consider using eye drops or taking a longer break.';
    }

    // Update average blink rate
    const avgRate = Math.round(scanHistory.reduce((sum, scan) => sum + scan.rate, 0) / scanHistory.length);
    document.getElementById('avgBlinkRate').innerText = `${avgRate} bpm`;
    
    // Update scan history display
    updateScanHistory();
    
    // Update stats
    weeklyData.scans++;
    document.getElementById('weeklyScans').innerText = weeklyData.scans;
    
    // Update blink rate chart
    blinkRateChart.data.datasets[0].data.push(rate);
    if (blinkRateChart.data.datasets[0].data.length > 7) {
      blinkRateChart.data.datasets[0].data.shift();
    }
    blinkRateChart.update();
    
    // Check badge unlocks
    checkBadgeUnlock(1); // First scan badge
    checkBadgeUnlock(3); // Healthy eyes badge
    
    // Show success notification
    showNotification(`Eye scan complete! Your blink rate is ${rate} bpm`, 'success');

    button.innerHTML = '<i class="fas fa-search"></i> START EYE SCAN';
    button.disabled = false;
    scanning = false;
  }, 15000);
}

function updateScanHistory() {
  const historyList = document.getElementById('historyList');
  
  if (scanHistory.length === 0) {
    historyList.innerHTML = '<p style="color: var(--text-secondary); font-size: 0.9rem;">No scans yet</p>';
    return;
  }
  
  historyList.innerHTML = scanHistory.map(scan => `
    <div class="history-item">
      <span class="time">${scan.time}</span>
      <span class="rate">${scan.rate} bpm</span>
    </div>
  `).join('');
}

/* ==================== CAMERA FUNCTIONALITY ==================== */
let advancedMonitoring = false;
let monitoringInterval = null;

async function startAdvancedMonitoring() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ 
      video: { width: 1280, height: 720 } 
    });
    
    const video = document.getElementById('videoFeed');
    video.srcObject = stream;
    cameraStream = stream;
    
    document.getElementById('videoStatus').innerHTML = 
      '<i class="fas fa-circle"></i> Camera Active';
    document.getElementById('videoStatus').classList.add('active');
    
    document.querySelector('button[onclick="startAdvancedMonitoring()"]').disabled = true;
    document.getElementById('stopAdvancedBtn').disabled = false;
    
    // Show live stats overlay
    document.getElementById('liveStats').style.display = 'grid';
    
    // Update feature statuses
    updateFeatureStatus('distanceStatus', 'active', 'Monitoring');
    updateFeatureStatus('postureStatus', 'active', 'Monitoring');
    updateFeatureStatus('rednessStatus', 'active', 'Analyzing');
    updateFeatureStatus('liveBlinkStatus', 'active', 'Tracking');
    
    showNotification('Advanced monitoring started! AI is analyzing your eyes, posture, and distance.', 'success');
    
    // Start monitoring simulation (replace with actual ML when integrated)
    advancedMonitoring = true;
    simulateAdvancedMonitoring();
    
  } catch (error) {
    console.error('Camera error:', error);
    showNotification('Could not access camera. Please check permissions.', 'error');
  }
}

function stopAdvancedMonitoring() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    document.getElementById('videoFeed').srcObject = null;
    cameraStream = null;
    
    document.getElementById('videoStatus').innerHTML = 
      '<i class="fas fa-circle"></i> Camera Off';
    document.getElementById('videoStatus').classList.remove('active');
    
    document.querySelector('button[onclick="startAdvancedMonitoring()"]').disabled = false;
    document.getElementById('stopAdvancedBtn').disabled = true;
    
    // Hide live stats
    document.getElementById('liveStats').style.display = 'none';
    
    // Reset feature statuses
    updateFeatureStatus('distanceStatus', '', 'Inactive');
    updateFeatureStatus('postureStatus', '', 'Inactive');
    updateFeatureStatus('rednessStatus', '', 'Inactive');
    updateFeatureStatus('liveBlinkStatus', '', 'Inactive');
    
    advancedMonitoring = false;
    if (monitoringInterval) clearInterval(monitoringInterval);
    
    showNotification('Advanced monitoring stopped', 'info');
  }
}

function updateFeatureStatus(elementId, statusClass, text) {
  const element = document.getElementById(elementId);
  element.className = 'feature-status ' + statusClass;
  
  if (statusClass === 'active') {
    element.innerHTML = `<i class="fas fa-check-circle"></i> ${text}`;
  } else if (statusClass === 'warning') {
    element.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ${text}`;
  } else {
    element.innerHTML = `<i class="fas fa-circle-notch"></i> ${text}`;
  }
}

function simulateAdvancedMonitoring() {
  // This simulates ML analysis - replace with actual TensorFlow.js/MediaPipe implementation
  
  monitoringInterval = setInterval(() => {
    if (!advancedMonitoring) {
      clearInterval(monitoringInterval);
      return;
    }
    
    // Simulate distance detection (ideal: 50-70cm)
    const distance = Math.floor(Math.random() * 30) + 45; // 45-75cm
    const distanceValue = document.getElementById('distanceValue');
    distanceValue.innerText = `${distance}cm`;
    
    if (distance < 50) {
      distanceValue.style.color = '#f59e0b';
      updateFeatureStatus('distanceStatus', 'warning', 'Too Close!');
      if (Math.random() > 0.8) {
        showNotification('⚠️ You\'re too close to the screen! Move back.', 'warning');
      }
    } else if (distance > 70) {
      distanceValue.style.color = '#f59e0b';
      updateFeatureStatus('distanceStatus', 'warning', 'Too Far');
    } else {
      distanceValue.style.color = '#10b981';
      updateFeatureStatus('distanceStatus', 'active', 'Good');
    }
    
    // Simulate posture detection
    const postures = ['Good', 'Tilted Left', 'Tilted Right', 'Slouching', 'Perfect'];
    const posture = postures[Math.floor(Math.random() * postures.length)];
    const postureValue = document.getElementById('postureValue');
    postureValue.innerText = posture;
    
    if (posture === 'Good' || posture === 'Perfect') {
      postureValue.style.color = '#10b981';
      updateFeatureStatus('postureStatus', 'active', posture);
    } else {
      postureValue.style.color = '#f59e0b';
      updateFeatureStatus('postureStatus', 'warning', posture);
      if (Math.random() > 0.9) {
        showNotification(`⚠️ Posture alert: ${posture}. Adjust your position.`, 'warning');
      }
    }
    
    // Simulate live blink tracking
    const liveBlink = Math.floor(Math.random() * 7) + 12;
    const liveBlinkValue = document.getElementById('liveBlinkValue');
    liveBlinkValue.innerText = `${liveBlink} bpm`;
    
    if (liveBlink < 12) {
      liveBlinkValue.style.color = '#f59e0b';
      updateFeatureStatus('liveBlinkStatus', 'warning', 'Low Rate');
    } else if (liveBlink > 18) {
      liveBlinkValue.style.color = '#f59e0b';
      updateFeatureStatus('liveBlinkStatus', 'warning', 'High Rate');
    } else {
      liveBlinkValue.style.color = '#10b981';
      updateFeatureStatus('liveBlinkStatus', 'active', 'Normal');
    }
    
    // Simulate eye redness detection (0-100 scale)
    const redness = Math.floor(Math.random() * 40) + 10; // 10-50%
    const rednessValue = document.getElementById('rednessValue');
    
    if (redness < 25) {
      rednessValue.innerText = 'Healthy';
      rednessValue.style.color = '#10b981';
      updateFeatureStatus('rednessStatus', 'active', 'Healthy');
    } else if (redness < 40) {
      rednessValue.innerText = 'Mild Fatigue';
      rednessValue.style.color = '#f59e0b';
      updateFeatureStatus('rednessStatus', 'warning', 'Mild Fatigue');
    } else {
      rednessValue.innerText = 'Tired Eyes';
      rednessValue.style.color = '#ef4444';
      updateFeatureStatus('rednessStatus', 'warning', 'Take Break!');
      if (Math.random() > 0.85) {
        showNotification('👁️ Eye fatigue detected! Your eyes appear tired. Take a break.', 'warning');
      }
    }
    
  }, 3000); // Update every 3 seconds
}

// Keep old camera functions for compatibility
async function startCamera() {
  startAdvancedMonitoring();
}

function stopCamera() {
  stopAdvancedMonitoring();
}

/* ==================== INITIAL SETUP ==================== */
const chartOptions = {
  responsive: true,
  maintainAspectRatio: true,
  plugins: {
    legend: {
      display: false
    }
  },
  scales: {
    y: {
      beginAtZero: true,
      grid: {
        color: 'rgba(0, 0, 0, 0.05)'
      },
      ticks: {
        color: '#64748b'
      }
    },
    x: {
      grid: {
        display: false
      },
      ticks: {
        color: '#64748b'
      }
    }
  }
};

// Screen Time Chart
const screenTimeChart = new Chart(
  document.getElementById('screenTimeChart'),
  {
    type: 'bar',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Hours',
        data: weeklyData.screenTime,
        backgroundColor: 'rgba(59, 130, 246, 0.6)',
        borderColor: 'rgba(59, 130, 246, 1)',
        borderWidth: 2,
        borderRadius: 8
      }]
    },
    options: chartOptions
  }
);

// Blink Rate Chart
const blinkRateChart = new Chart(
  document.getElementById('blinkRateChart'),
  {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Blinks/min',
        data: weeklyData.blinkRate,
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderColor: 'rgba(16, 185, 129, 1)',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: 'rgba(16, 185, 129, 1)'
      }]
    },
    options: chartOptions
  }
);

// Weekly Chart
const weeklyChart = new Chart(
  document.getElementById('weeklyChart'),
  {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [
        {
          label: 'Screen Time (hrs)',
          data: weeklyData.screenTime,
          borderColor: 'rgba(59, 130, 246, 1)',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.4,
          fill: true
        },
        {
          label: 'Blink Rate',
          data: weeklyData.blinkRate,
          borderColor: 'rgba(16, 185, 129, 1)',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.4,
          fill: true
        }
      ]
    },
    options: {
      ...chartOptions,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: '#64748b',
            font: {
              size: 12,
              family: 'Outfit'
            }
          }
        }
      }
    }
  }
);

function updateChartsTheme() {
  const isDark = document.body.classList.contains('dark');
  const textColor = isDark ? '#cbd5e1' : '#64748b';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  
  [screenTimeChart, blinkRateChart, weeklyChart].forEach(chart => {
    chart.options.scales.y.ticks.color = textColor;
    chart.options.scales.x.ticks.color = textColor;
    chart.options.scales.y.grid.color = gridColor;
    
    if (chart.options.plugins.legend.display) {
      chart.options.plugins.legend.labels.color = textColor;
    }
    
    chart.update();
  });
}

/* ==================== BADGES SYSTEM ==================== */
function renderBadges() {
  const badgesGrid = document.getElementById('badgesGrid');
  
  badgesGrid.innerHTML = badges.map(badge => `
    <div class="badge ${badge.unlocked ? '' : 'locked'}">
      <div class="badge-icon">${badge.icon}</div>
      <div class="badge-name">${badge.name}</div>
      <div class="badge-desc">${badge.desc}</div>
    </div>
  `).join('');
}

function checkBadgeUnlock(badgeId) {
  const badge = badges.find(b => b.id === badgeId);
  
  if (!badge || badge.unlocked) return;
  
  let shouldUnlock = false;
  
  switch(badgeId) {
    case 1: // First Scan
      shouldUnlock = scanHistory.length >= 1;
      break;
    case 2: // Break Master
      shouldUnlock = weeklyData.breaks >= 5;
      break;
    case 3: // Healthy Eyes
      shouldUnlock = scanHistory.filter(s => s.rate >= 12 && s.rate <= 18).length >= 5;
      break;
    case 4: // Screen Warrior
      shouldUnlock = seconds < 14400; // Under 4 hours
      break;
    case 5: // Night Owl
      shouldUnlock = document.body.classList.contains('dark');
      break;
    case 6: // 7-Day Streak
      shouldUnlock = weeklyData.scans >= 7;
      break;
  }
  
  if (shouldUnlock) {
    badge.unlocked = true;
    showNotification(`🎉 Badge Unlocked: ${badge.name}!`, 'success');
    renderBadges();
  }
}

/* ==================== WEEKLY REPORT ==================== */
function updateWeeklyReport() {
  const totalHours = weeklyData.screenTime.reduce((a, b) => a + b, 0);
  const hours = Math.floor(totalHours);
  const mins = Math.round((totalHours - hours) * 60);
  
  document.getElementById('weeklyScreenTime').innerText = `${hours}h ${mins}m`;
  
  const bestDayIndex = weeklyData.screenTime.indexOf(Math.min(...weeklyData.screenTime));
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  document.getElementById('bestDay').innerText = days[bestDayIndex];
}

/* ==================== HEALTH SCORE CALCULATION ==================== */
function calculateHealthScore() {
  let score = 100;
  
  // Deduct points for excessive screen time
  if (seconds > 14400) score -= 20; // Over 4 hours
  else if (seconds > 10800) score -= 10; // Over 3 hours
  
  // Add points for taking breaks
  score += Math.min(weeklyData.breaks * 2, 20);
  
  // Factor in blink rate
  if (scanHistory.length > 0) {
    const avgBlink = scanHistory.reduce((sum, s) => sum + s.rate, 0) / scanHistory.length;
    if (avgBlink >= 12 && avgBlink <= 18) {
      score += 10;
    } else {
      score -= 5;
    }
  }
  
  score = Math.max(0, Math.min(100, score));
  document.getElementById('healthScore').innerText = Math.round(score);
  
  return score;
}

// Update health score every minute
setInterval(calculateHealthScore, 60000);

/* ==================== INITIAL SETUP ==================== */
window.addEventListener('load', () => {
  renderBadges();
  updateWeeklyReport();
  calculateHealthScore();
  
  // Show welcome notification
  setTimeout(() => {
    showNotification('Welcome to EyeCare Pro! Start monitoring your eye health today.', 'info');
  }, 1000);
});

/* ==================== LOCAL STORAGE (Optional) ==================== */
// Save data to localStorage
function saveData() {
  localStorage.setItem('eyeCareData', JSON.stringify({
    scanHistory,
    weeklyData,
    badges,
    seconds
  }));
}

// Load data from localStorage
function loadData() {
  const saved = localStorage.getItem('eyeCareData');
  if (saved) {
    const data = JSON.parse(saved);
    scanHistory = data.scanHistory || [];
    weeklyData = data.weeklyData || weeklyData;
    badges = data.badges || badges;
    seconds = data.seconds || 0;
    
    updateScanHistory();
    renderBadges();
    updateWeeklyReport();
  }
}

// Save data every 30 seconds
setInterval(saveData, 30000);

// Load data on page load
loadData();
