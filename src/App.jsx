import { useState, useEffect } from 'react'
import './App.css'

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Get today's date as YYYY-MM-DD string in local timezone
function getTodayString() {
  const now = new Date()
  return now.toISOString().split('T')[0]
}

// Get date string for N days ago
function getDateString(daysAgo) {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  return date.toISOString().split('T')[0]
}

// Format date for display (e.g., "Jan 9")
function formatDate(dateString) {
  const date = new Date(dateString + 'T00:00:00')
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ============================================================================
// PLAN DEFINITIONS
// ============================================================================

// Hardcoded initial 7-day plan for beginners
// Each plan has a difficulty level (1-10) used for adaptation
// SHORTCUT: Plans are simple walk/run intervals, kept intentionally basic
const INITIAL_PLANS = [
  { level: 1, description: 'Walk 3 min, Run 1 min — repeat 3 times' },
  { level: 2, description: 'Walk 3 min, Run 2 min — repeat 3 times' },
  { level: 3, description: 'Walk 2 min, Run 2 min — repeat 4 times' },
  { level: 4, description: 'Walk 2 min, Run 3 min — repeat 3 times' },
  { level: 5, description: 'Walk 2 min, Run 3 min — repeat 4 times' },
  { level: 6, description: 'Walk 1 min, Run 3 min — repeat 4 times' },
  { level: 7, description: 'Walk 1 min, Run 4 min — repeat 4 times' },
]

// Extended plans for progression beyond initial 7 days
const EXTENDED_PLANS = [
  { level: 8, description: 'Walk 1 min, Run 5 min — repeat 3 times' },
  { level: 9, description: 'Walk 1 min, Run 6 min — repeat 3 times' },
  { level: 10, description: 'Walk 1 min, Run 7 min — repeat 3 times' },
]

// Get all plans combined
function getAllPlans() {
  return [...INITIAL_PLANS, ...EXTENDED_PLANS]
}

// Get plan by level (clamped to valid range)
function getPlanByLevel(level) {
  const plans = getAllPlans()
  const clampedLevel = Math.max(1, Math.min(level, plans.length))
  return plans[clampedLevel - 1]
}

// ============================================================================
// LOCALSTORAGE MANAGEMENT
// ============================================================================

const STORAGE_KEY = 'running_app_data'

function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return JSON.parse(stored)
    }
  } catch (e) {
    // If parsing fails, return default
    console.error('Failed to load data:', e)
  }
  return getDefaultData()
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (e) {
    console.error('Failed to save data:', e)
  }
}

function getDefaultData() {
  return {
    // Current difficulty level (1-10)
    currentLevel: 1,
    // Start date of the journey (first app open)
    startDate: getTodayString(),
    // Record of completed days: { [dateString]: { completed: boolean, feeling: 'easy'|'okay'|'tired' } }
    history: {},
  }
}

// ============================================================================
// ADAPTATION LOGIC
// ============================================================================

// Calculate next day's level based on feeling
// RULES:
// - Easy: increase by 1 (never more than 1 step per day)
// - Okay: stay same
// - Tired: decrease by 1
// - Skipped: repeat last completed level (handled elsewhere)
function getNextLevel(currentLevel, feeling) {
  switch (feeling) {
    case 'easy':
      return Math.min(currentLevel + 1, getAllPlans().length)
    case 'tired':
      return Math.max(currentLevel - 1, 1)
    case 'okay':
    default:
      return currentLevel
  }
}

// ============================================================================
// ENCOURAGEMENT MESSAGES
// ============================================================================

// SHORTCUT: Simple rotating messages, no personalization
function getEncouragement(dayNumber, isCompleted) {
  if (isCompleted) {
    return 'Great work today. Rest well.'
  }

  const messages = [
    'One step at a time.',
    'You showed up. That matters.',
    'Progress, not perfection.',
    'Your body will thank you.',
    'Consistency beats intensity.',
    'Trust the process.',
    'Small steps add up.',
  ]

  // Use day number to rotate through messages
  return messages[(dayNumber - 1) % messages.length]
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================

function App() {
  const [screen, setScreen] = useState('home') // 'home' | 'history' | 'settings'
  const [data, setData] = useState(null)
  const [showFeelingPrompt, setShowFeelingPrompt] = useState(false)

  // Load data on mount
  useEffect(() => {
    setData(loadData())
  }, [])

  // Save data whenever it changes
  useEffect(() => {
    if (data) {
      saveData(data)
    }
  }, [data])

  // Handle midnight reset check
  // SHORTCUT: We check on every render if today changed, rather than using timers
  useEffect(() => {
    if (!data) return

    const today = getTodayString()
    const todayEntry = data.history[today]

    // If we have an entry for today, nothing to reset
    // If not, app naturally shows today's plan (which may be adapted from yesterday)
  }, [data])

  if (!data) {
    return <div className="loading">Loading...</div>
  }

  // Calculate day number in journey
  const startDate = new Date(data.startDate + 'T00:00:00')
  const today = new Date(getTodayString() + 'T00:00:00')
  const dayNumber = Math.floor((today - startDate) / (1000 * 60 * 60 * 24)) + 1

  // Get today's entry
  const todayString = getTodayString()
  const todayEntry = data.history[todayString]
  const isCompleted = todayEntry?.completed || false

  // Get today's plan
  const todayPlan = getPlanByLevel(data.currentLevel)

  // Handle marking today as done
  function handleMarkDone() {
    setShowFeelingPrompt(true)
  }

  // Handle feeling selection
  function handleFeelingSelect(feeling) {
    const newLevel = getNextLevel(data.currentLevel, feeling)

    setData({
      ...data,
      currentLevel: newLevel,
      history: {
        ...data.history,
        [todayString]: {
          completed: true,
          feeling: feeling,
          level: data.currentLevel, // Store the level they completed
        },
      },
    })

    setShowFeelingPrompt(false)
  }

  // Handle reset all data
  function handleResetAll() {
    if (window.confirm('This will erase all your progress. Are you sure?')) {
      setData(getDefaultData())
      setScreen('home')
    }
  }

  // Handle reset plan (keep history but restart level)
  function handleResetPlan() {
    if (window.confirm('This will restart your plan from day 1. Your history will be kept.')) {
      setData({
        ...data,
        currentLevel: 1,
        startDate: getTodayString(),
      })
      setScreen('home')
    }
  }

  // Get last 7 days for the graph
  function getLast7Days() {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const dateStr = getDateString(i)
      const entry = data.history[dateStr]
      days.push({
        date: dateStr,
        entry: entry || null,
      })
    }
    return days
  }

  // Render based on current screen
  return (
    <div className="app">
      {screen === 'home' && (
        <HomeScreen
          dayNumber={dayNumber}
          plan={todayPlan}
          isCompleted={isCompleted}
          showFeelingPrompt={showFeelingPrompt}
          onMarkDone={handleMarkDone}
          onFeelingSelect={handleFeelingSelect}
          encouragement={getEncouragement(dayNumber, isCompleted)}
          last7Days={getLast7Days()}
          onNavigate={setScreen}
        />
      )}

      {screen === 'history' && (
        <HistoryScreen
          history={data.history}
          startDate={data.startDate}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          onResetPlan={handleResetPlan}
          onResetAll={handleResetAll}
          onBack={() => setScreen('home')}
        />
      )}
    </div>
  )
}

// ============================================================================
// HOME SCREEN (90% of usage)
// ============================================================================

function HomeScreen({
  dayNumber,
  plan,
  isCompleted,
  showFeelingPrompt,
  onMarkDone,
  onFeelingSelect,
  encouragement,
  last7Days,
  onNavigate
}) {
  return (
    <div className="screen home-screen">
      <header className="header">
        <h1 className="app-title">Running</h1>
        <nav className="nav">
          <button className="nav-btn" onClick={() => onNavigate('history')}>History</button>
          <button className="nav-btn" onClick={() => onNavigate('settings')}>Settings</button>
        </nav>
      </header>

      <main className="main">
        <div className="day-indicator">Day {dayNumber}</div>

        <div className="plan-card">
          <div className="plan-label">Today's Plan</div>
          <div className="plan-text">{plan.description}</div>
        </div>

        {!isCompleted && !showFeelingPrompt && (
          <button className="primary-btn" onClick={onMarkDone}>
            Mark as Done
          </button>
        )}

        {showFeelingPrompt && (
          <div className="feeling-prompt">
            <div className="feeling-label">How did today feel?</div>
            <div className="feeling-options">
              <button
                className="feeling-btn"
                onClick={() => onFeelingSelect('easy')}
              >
                Easy
              </button>
              <button
                className="feeling-btn"
                onClick={() => onFeelingSelect('okay')}
              >
                Okay
              </button>
              <button
                className="feeling-btn"
                onClick={() => onFeelingSelect('tired')}
              >
                Tired
              </button>
            </div>
          </div>
        )}

        {isCompleted && (
          <div className="completed-message">Done for today</div>
        )}

        <div className="encouragement">{encouragement}</div>

        <ProgressGraph days={last7Days} />
      </main>
    </div>
  )
}

// ============================================================================
// PROGRESS GRAPH
// ============================================================================

// SHORTCUT: Simple SVG dot graph inspired by iPhone health app
// Maps feelings to effort: Easy=1 (bottom), Okay=2 (middle), Tired=3 (top)
// Kept minimal - no axis labels, just visual dots
function ProgressGraph({ days }) {
  const width = 280
  const height = 80
  const padding = { top: 15, bottom: 25, left: 20, right: 20 }
  const graphWidth = width - padding.left - padding.right
  const graphHeight = height - padding.top - padding.bottom

  // Calculate points for completed days
  const points = []
  days.forEach((day, index) => {
    if (day.entry?.completed) {
      const x = padding.left + (index / 6) * graphWidth
      const feelingMap = { easy: 1, okay: 2, tired: 3 }
      const effort = feelingMap[day.entry.feeling] || 2
      // Invert Y so higher effort (tired) is higher on graph
      const y = padding.top + graphHeight - ((effort - 1) / 2) * graphHeight
      points.push({ x, y, date: day.date, effort, feeling: day.entry.feeling })
    }
  })

  // Create path from points
  let pathD = ''
  if (points.length > 1) {
    pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  }

  return (
    <div className="progress-graph">
      <div className="graph-label">Last 7 Days</div>
      <svg width={width} height={height} className="graph-svg">
        {/* Subtle horizontal grid lines */}
        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left + graphWidth}
          y2={padding.top}
          className="graph-grid"
        />
        <line
          x1={padding.left}
          y1={padding.top + graphHeight / 2}
          x2={padding.left + graphWidth}
          y2={padding.top + graphHeight / 2}
          className="graph-grid"
        />
        <line
          x1={padding.left}
          y1={padding.top + graphHeight}
          x2={padding.left + graphWidth}
          y2={padding.top + graphHeight}
          className="graph-grid"
        />

        {/* Line connecting points */}
        {pathD && (
          <path d={pathD} className="graph-line" fill="none" />
        )}

        {/* Dots for each completed day */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={5}
            className="graph-dot"
          />
        ))}

        {/* X-axis day labels */}
        {days.map((day, i) => (
          <text
            key={i}
            x={padding.left + (i / 6) * graphWidth}
            y={height - 5}
            className="graph-day-label"
            textAnchor="middle"
          >
            {formatDate(day.date).split(' ')[1]}
          </text>
        ))}

        {/* Dot indicators for skipped days (empty circles) */}
        {days.map((day, i) => {
          if (!day.entry?.completed) {
            const x = padding.left + (i / 6) * graphWidth
            const y = padding.top + graphHeight / 2
            return (
              <circle
                key={`skip-${i}`}
                cx={x}
                cy={y}
                r={3}
                className="graph-dot-skipped"
              />
            )
          }
          return null
        })}
      </svg>

      {points.length === 0 && (
        <div className="graph-empty">Complete your first run to see progress</div>
      )}
    </div>
  )
}

// ============================================================================
// HISTORY SCREEN
// ============================================================================

function HistoryScreen({ history, startDate, onBack }) {
  // Get all days from start to today
  const start = new Date(startDate + 'T00:00:00')
  const today = new Date(getTodayString() + 'T00:00:00')
  const days = []

  // Build list from today backwards
  for (let d = new Date(today); d >= start; d.setDate(d.getDate() - 1)) {
    const dateStr = d.toISOString().split('T')[0]
    const entry = history[dateStr]
    days.push({
      date: dateStr,
      status: entry?.completed ? 'Done' : 'Skipped',
      feeling: entry?.feeling || null,
    })
  }

  return (
    <div className="screen history-screen">
      <header className="header">
        <button className="back-btn" onClick={onBack}>Back</button>
        <h1 className="screen-title">History</h1>
        <div className="header-spacer"></div>
      </header>

      <main className="main">
        {days.length === 0 ? (
          <div className="empty-state">No history yet</div>
        ) : (
          <ul className="history-list">
            {days.map((day) => (
              <li key={day.date} className="history-item">
                <span className="history-date">{formatDate(day.date)}</span>
                <span className={`history-status ${day.status.toLowerCase()}`}>
                  {day.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

// ============================================================================
// SETTINGS SCREEN
// ============================================================================

function SettingsScreen({ onResetPlan, onResetAll, onBack }) {
  return (
    <div className="screen settings-screen">
      <header className="header">
        <button className="back-btn" onClick={onBack}>Back</button>
        <h1 className="screen-title">Settings</h1>
        <div className="header-spacer"></div>
      </header>

      <main className="main">
        <div className="settings-section">
          <button className="settings-btn" onClick={onResetPlan}>
            Reset Plan
            <span className="settings-btn-desc">Restart from day 1, keep history</span>
          </button>

          <button className="settings-btn danger" onClick={onResetAll}>
            Clear All Data
            <span className="settings-btn-desc">Erase everything and start fresh</span>
          </button>
        </div>
      </main>
    </div>
  )
}

export default App
