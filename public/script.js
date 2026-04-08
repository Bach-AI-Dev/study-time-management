// ================= STATE MANAGEMENT =================
let tasks = [];
let currentTaskIndex = -1;
let isPaused = false;
let isDistracting = false;
let distractionCount = 0;
const API_BASE_URL = 'http://localhost:8080/api';

// ================= DOM ELEMENTS =================
const serverStatus = document.getElementById('serverStatus');
const tasksList = document.getElementById('tasksList');
const timerDisplay = document.getElementById('timerDisplay');
const statusBox = document.getElementById('statusBox');
const currentTaskName = document.getElementById('currentTaskName');
const pauseBtn = document.getElementById('pauseBtn');
const resumeBtn = document.getElementById('resumeBtn');
const stopBtn = document.getElementById('stopBtn');
const warningOverlay = document.getElementById('warningOverlay');
const notification = document.getElementById('notification');
const taskCounter = document.getElementById('taskCounter');
const completedCount = document.getElementById('completedCount');
const remainingCount = document.getElementById('remainingCount');
const distractionCountEl = document.getElementById('distractionCount');
const totalTimeEl = document.getElementById('totalTime');
const progressFill = document.getElementById('progressFill');

// ================= API CALLS =================
async function fetchTasks() {
    try {
        const response = await fetch(`${API_BASE_URL}/get-tasks`);
        if (!response.ok) throw new Error('Network error');
        const data = await response.json();
        tasks = data.tasks;
        currentTaskIndex = data.current_task_index;
        updateServerStatus(true);
        renderTasks();
        updateStats();
    } catch (error) {
        console.error('Error fetching tasks:', error);
        updateServerStatus(false);
    }
}

async function fetchStatus() {
    try {
        const response = await fetch(`${API_BASE_URL}/status`);
        if (!response.ok) throw new Error('Network error');
        const data = await response.json();
        updateServerStatus(true);
        return data;
    } catch (error) {
        console.error('Error fetching status:', error);
        updateServerStatus(false);
        return null;
    }
}

async function startTask(index) {
    try {
        const response = await fetch(`${API_BASE_URL}/start-task`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ index })
        });
        const data = await response.json();
        if (data.success) {
            currentTaskIndex = index;
            isPaused = false;
            distractionCount = 0;
            await fetchTasks();
            showNotification('✅ ' + data.message);
        } else {
            showNotification('❌ ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error starting task:', error);
        showNotification('❌ Lỗi khi bắt đầu nhiệm vụ', 'error');
    }
}

async function pauseTask() {
    try {
        const response = await fetch(`${API_BASE_URL}/pause-task`, {
            method: 'POST'
        });
        const data = await response.json();
        if (data.success) {
            isPaused = true;
            updateControls();
            showNotification('⏸ Đã tạm dừng');
        }
    } catch (error) {
        console.error('Error pausing task:', error);
    }
}

async function resumeTask() {
    try {
        const response = await fetch(`${API_BASE_URL}/resume-task`, {
            method: 'POST'
        });
        const data = await response.json();
        if (data.success) {
            isPaused = false;
            updateControls();
            showNotification('▶ Đã tiếp tục');
        }
    } catch (error) {
        console.error('Error resuming task:', error);
    }
}

// ================= UI UPDATES =================
function updateServerStatus(isOnline) {
    if (isOnline) {
        serverStatus.textContent = '🟢 Kết nối';
        serverStatus.classList.add('online');
        serverStatus.classList.remove('offline');
    } else {
        serverStatus.textContent = '🔴 Ngắt kết nối';
        serverStatus.classList.add('offline');
        serverStatus.classList.remove('online');
    }
}

function renderTasks() {
    if (tasks.length === 0) {
        tasksList.innerHTML = '<div class="loading">Không có nhiệm vụ</div>';
        return;
    }

    tasksList.innerHTML = tasks.map((task, index) => {
        const isActive = index === currentTaskIndex && task.trang_thai === 1;
        const isCompleted = task.trang_thai === 2;
        const progress = task.thoi_gian_giay > 0 
            ? (task.thoi_gian_da_lam / task.thoi_gian_giay) * 100 
            : 0;

        return `
            <div class="task-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}">
                <div class="task-header">
                    <div class="task-name">${task.ten}</div>
                    <div class="task-status">
                        ${isCompleted ? '✓ Hoàn thành' : isActive ? '⏱ Đang làm' : '○ Chưa làm'}
                    </div>
                </div>
                <div class="progress-container">
                    <div class="progress-bar-bg">
                        <div class="progress-bar" style="width: ${Math.min(progress, 100)}%"></div>
                    </div>
                </div>
                <div class="task-time">
                    <span>${task.thoi_gian_da_lam} / ${task.thoi_gian_giay} giây</span>
                    <span>${Math.round(progress)}%</span>
                </div>
                <button 
                    class="start-btn" 
                    onclick="startTask(${index})"
                    ${isCompleted ? 'disabled' : ''}
                >
                    ${isActive ? '⏹ Dừng' : '▶ Bắt đầu'}
                </button>
            </div>
        `;
    }).join('');
}

function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function updateTimer() {
    if (currentTaskIndex >= 0 && currentTaskIndex < tasks.length) {
        const task = tasks[currentTaskIndex];
        const remaining = Math.max(0, task.thoi_gian_giay - task.thoi_gian_da_lam);
        const progress = (task.thoi_gian_da_lam / task.thoi_gian_giay) * 100;
        
        timerDisplay.textContent = formatTime(remaining);
        progressFill.style.width = progress + '%';

        if (remaining === 0) {
            timerDisplay.classList.add('warning');
        } else {
            timerDisplay.classList.remove('warning');
        }
    } else {
        timerDisplay.textContent = '00:00:00';
        progressFill.style.width = '0%';
    }
}

function updateStatusDisplay() {
    if (currentTaskIndex < 0) {
        statusBox.className = 'status-box';
        statusBox.innerHTML = '<div class="status-icon">⏳</div><div class="status-text">Chọn nhiệm vụ</div>';
        currentTaskName.textContent = '👋 Chọn một nhiệm vụ để bắt đầu';
        return;
    }

    const task = tasks[currentTaskIndex];
    currentTaskName.textContent = `📌 ${task.ten}`;

    if (isPaused) {
        statusBox.className = 'status-box focus';
        statusBox.innerHTML = '<div class="status-icon">⏸</div><div class="status-text">Đang tạm dừng</div>';
        timerDisplay.classList.remove('warning');
    } else if (isDistracting) {
        statusBox.className = 'status-box distraction';
        statusBox.innerHTML = '<div class="status-icon">⚠️</div><div class="status-text">Đang xao nhãng!</div>';
        timerDisplay.classList.add('warning');
    } else {
        statusBox.className = 'status-box focus';
        statusBox.innerHTML = '<div class="status-icon">✅</div><div class="status-text">Đang tập trung</div>';
        timerDisplay.classList.remove('warning');
    }
}

function updateControls() {
    const hasActiveTask = currentTaskIndex >= 0;
    pauseBtn.disabled = !hasActiveTask || isPaused;
    resumeBtn.disabled = !hasActiveTask || !isPaused;
    stopBtn.disabled = !hasActiveTask;
}

function updateStats() {
    const completed = tasks.filter(t => t.trang_thai === 2).length;
    const remaining = tasks.length - completed;
    const total = tasks.reduce((sum, t) => sum + t.thoi_gian_giay, 0);

    taskCounter.textContent = `${completed}/${tasks.length}`;
    completedCount.textContent = completed;
    remainingCount.textContent = remaining;
    distractionCountEl.textContent = distractionCount;
    totalTimeEl.textContent = `Tổng: ${formatTime(total)}`;
}

function showNotification(message, type = 'success') {
    notification.textContent = message;
    notification.className = `notification show ${type}`;
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// ================= MAIN UPDATE LOOP =================
async function updateAllData() {
    const status = await fetchStatus();
    if (!status) return;

    currentTaskIndex = status.index_dang_lam;
    isPaused = status.dang_tam_dung;

    // Handle distraction warning
    if (status.hop_le === false && currentTaskIndex >= 0 && !isPaused) {
        if (!isDistracting) {
            isDistracting = true;
            distractionCount++;
            warningOverlay.classList.add('active');
        }
    } else {
        if (isDistracting) {
            isDistracting = false;
            warningOverlay.classList.remove('active');
        }
    }

    updateTimer();
    updateStatusDisplay();
    updateControls();
    renderTasks();
    updateStats();
}

// ================= EVENT LISTENERS =================
pauseBtn.addEventListener('click', pauseTask);
resumeBtn.addEventListener('click', resumeTask);
stopBtn.addEventListener('click', () => {
    if (currentTaskIndex >= 0) {
        startTask(-1);
    }
});

// ================= INITIALIZATION =================
async function init() {
    await fetchTasks();
    updateAllData();
    
    // Update every 1 second
    setInterval(updateAllData, 1000);

    // Refresh tasks every 5 seconds
    setInterval(fetchTasks, 5000);
}

// Start the app
window.addEventListener('load', init);