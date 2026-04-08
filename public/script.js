// ================= STATE MANAGEMENT =================
let tasks = [];
let currentTaskIndex = -1;
let isPaused = false;
let isDistracting = false;
let distractionCount = 0;

const API_BASE_URL = 'http://localhost:8080/api';

// ================= DOM ELEMENTS =================
const tasksList = document.getElementById('tasksList');
const timerDisplay = document.getElementById('timerDisplay');
const currentTaskName = document.getElementById('currentTaskName');
const pauseBtn = document.getElementById('pauseBtn');
const resumeBtn = document.getElementById('resumeBtn');
const warningOverlay = document.getElementById('warningOverlay');

// ================= API CALLS =================
async function fetchTasks() {
    try {
        console.log('🔄 Fetching tasks...');
        const response = await fetch(`${API_BASE_URL}/get-tasks`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        console.log('✅ Tasks received:', data);
        
        if (!data.tasks || data.tasks.length === 0) {
            console.warn('⚠️ No tasks in response');
            tasksList.innerHTML = '<div class="no-task-message">Không có nhiệm vụ trong CSV</div>';
            return;
        }
        
        tasks = data.tasks;
        currentTaskIndex = data.current_task_index;
        renderTasks();
        updateStats();
    } catch (error) {
        console.error('❌ Error fetching tasks:', error);
        tasksList.innerHTML = `<div class="no-task-message">❌ Lỗi: ${error.message}</div>`;
    }
}

async function fetchStatus() {
    try {
        const response = await fetch(`${API_BASE_URL}/status`);
        if (!response.ok) throw new Error('Network error');
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching status:', error);
        return null;
    }
}

async function startTask(index) {
    try {
        console.log('🚀 Starting task:', index);
        const response = await fetch(`${API_BASE_URL}/start-task`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ index })
        });
        const data = await response.json();
        if (data.success) {
            currentTaskIndex = index;
            isPaused = false;
            await fetchTasks();
        }
    } catch (error) {
        console.error('Error starting task:', error);
    }
}

async function pauseTask() {
    try {
        const response = await fetch(`${API_BASE_URL}/pause-task`, {
            method: 'POST'
        });
        await response.json();
        isPaused = true;
        updateControls();
    } catch (error) {
        console.error('Error pausing task:', error);
    }
}

async function resumeTask() {
    try {
        const response = await fetch(`${API_BASE_URL}/resume-task`, {
            method: 'POST'
        });
        await response.json();
        isPaused = false;
        updateControls();
    } catch (error) {
        console.error('Error resuming task:', error);
    }
}

// ================= UI RENDERING =================
function renderTasks() {
    console.log('🎨 Rendering tasks:', tasks.length);
    if (tasks.length === 0) {
        tasksList.innerHTML = '<div class="no-task-message">Không có nhiệm vụ</div>';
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
                <div class="progress-bar-container">
                    <div class="progress-bar" style="width: ${Math.min(progress, 100)}%"></div>
                </div>
                <div class="task-time">
                    ${task.thoi_gian_da_lam} / ${task.thoi_gian_giay} giây (${Math.round(progress)}%)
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
        timerDisplay.textContent = formatTime(remaining);
        
        if (remaining === 0) {
            timerDisplay.classList.add('warning');
        } else {
            timerDisplay.classList.remove('warning');
        }
    } else {
        timerDisplay.textContent = '00:00:00';
        timerDisplay.classList.remove('warning');
    }
}

function updateStatusDisplay() {
    if (currentTaskIndex < 0) {
        currentTaskName.textContent = '👋 Chọn một nhiệm vụ để bắt đầu';
        return;
    }

    const task = tasks[currentTaskIndex];
    currentTaskName.textContent = `📌 ${task.ten}`;
}

function updateControls() {
    const hasActiveTask = currentTaskIndex >= 0;
    pauseBtn.disabled = !hasActiveTask || isPaused;
    resumeBtn.disabled = !hasActiveTask || !isPaused;
}

function updateStats() {
    const completed = tasks.filter(t => t.trang_thai === 2).length;
    console.log(`📊 Stats: ${completed}/${tasks.length} completed`);
}

// ================= MAIN UPDATE LOOP =================
async function updateAllData() {
    const status = await fetchStatus();
    if (!status) return;

    currentTaskIndex = status.index_dang_lam;
    isPaused = status.dang_tam_dung;

    if (status.hop_le === false && currentTaskIndex >= 0 && !isPaused) {
        isDistracting = true;
        warningOverlay.classList.add('active');
    } else {
        isDistracting = false;
        warningOverlay.classList.remove('active');
    }

    updateTimer();
    updateStatusDisplay();
    updateControls();
    renderTasks();
}

// ================= EVENT LISTENERS =================
pauseBtn.addEventListener('click', pauseTask);
resumeBtn.addEventListener('click', resumeTask);

// ================= INITIALIZATION =================
async function init() {
    console.log('🚀 Initializing app...');
    await fetchTasks();
    await updateAllData();
    
    // Update mỗi 1 giây
    setInterval(updateAllData, 1000);
    
    // Refresh tasks mỗi 5 giây
    setInterval(fetchTasks, 5000);
    
    console.log('✅ App initialized');
}

// Start the app
window.addEventListener('load', init);