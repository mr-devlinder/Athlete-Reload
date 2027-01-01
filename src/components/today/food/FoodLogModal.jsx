import { useEffect, useRef, useState } from 'react'
import { formatRecordingTime, useAudioRecorder } from '../../../hooks/useAudioRecorder'
import {
  findFoodByBarcode,
  getFoodCuratorStatus,
  loadFoodDetails,
  recordFoodUsage,
  searchFoods,
  verifyFood,
} from '../../../lib/foodApi'
import { attachFoodBarcode, normalizeFoodBarcode } from '../../../lib/foodBarcode'
import { getCanonicalServing } from '../../../lib/foodServing'
import { mealOptions } from '../../../lib/nutrition'
import { BookmarkButton } from './BookmarkButton'
import { useSavedFoods } from './useSavedFoods'
import { AppIcon } from '../../ui/AppIcon'
import { ManualFoodForm } from './ManualFoodForm'

export function FoodLogModal({ eatenAt, initialMeal, onEatenAt, onSave, onSelectFood }) {
  const [meal, setMeal] = useState(initialMeal)
  const [query, setQuery] = useState('')
  // Null until something is searched or scanned, so saved foods are the first thing offered.
  const [results, setResults] = useState(null)
  const [message, setMessage] = useState('')
  const [scannerStatus, setScannerStatus] = useState('idle')
  const [pendingBarcode, setPendingBarcode] = useState('')
  const [isManualEntryOpen, setIsManualEntryOpen] = useState(false)
  const { error: savedError, isSaved, savedFoods, toggleSaved } = useSavedFoods()
  const [isFoodCurator, setIsFoodCurator] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const scanTimerRef = useRef(null)
  const readerRef = useRef(null)
  const scannerControlsRef = useRef(null)
  const scannerSessionRef = useRef(0)
  const mountedRef = useRef(true)
  const voiceRecorderRef = useRef(null)
  const isScanning = !['idle', 'error'].includes(scannerStatus)
  const voiceRecorder = useAudioRecorder({
    maxSeconds: 45,
    onTranscript: (value) => setQuery(value),
  })
  voiceRecorderRef.current = voiceRecorder

  useEffect(() => {
    getFoodCuratorStatus().then(setIsFoodCurator).catch(() => {})
    return () => {
      mountedRef.current = false
      stopScanner(false)
      voiceRecorderRef.current?.stop({ cancelled: true })
    }
  }, [])

  function releaseCamera() {
    if (scanTimerRef.current) window.clearTimeout(scanTimerRef.current)
    scanTimerRef.current = null
    scannerControlsRef.current?.stop?.()
    scannerControlsRef.current = null
    readerRef.current?.reset?.()
    readerRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
  }

  function stopScanner(updateState = true) {
    scannerSessionRef.current += 1
    releaseCamera()
    if (updateState && mountedRef.current) setScannerStatus('idle')
  }

  async function startScanner() {
    stopScanner(false)
    setPendingBarcode('')
    await initializeScanner(0)
  }

  async function initializeScanner(attempt) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Camera scanning is not available here. Enter the barcode number below instead.')
      setScannerStatus('error')
      return
    }

    const sessionId = scannerSessionRef.current
    try {
      setMessage(attempt ? 'Camera did not start. Retrying...' : 'Waiting for camera permission...')
      setScannerStatus(attempt ? 'retrying' : 'requesting')
      const constraints = attempt
        ? { facingMode: 'environment' }
        : { facingMode: { ideal: 'environment' }, height: { ideal: 720 }, width: { ideal: 1280 } }
      const stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false })
      if (sessionId !== scannerSessionRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      setMessage('Starting camera...')
      setScannerStatus('starting')
      const videoElement = await waitForVideoElement(videoRef, sessionId, scannerSessionRef)
      videoElement.srcObject = stream
      await waitForVideoPlayback(videoElement, sessionId, scannerSessionRef)
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      if (sessionId !== scannerSessionRef.current) return
      const reader = new BrowserMultiFormatReader()
      readerRef.current = reader
      scannerControlsRef.current = await reader.decodeFromStream(stream, videoElement, async (result) => {
        if (!result || sessionId !== scannerSessionRef.current) return
        const normalizedBarcode = normalizeFoodBarcode(result.getText())
        if (!normalizedBarcode) return
        setPendingBarcode(normalizedBarcode)
        stopScanner()
        try {
          const food = await findFoodByBarcode(normalizedBarcode)
          setResults(food ? [food] : [])
          setMessage(food
            ? `Barcode ${normalizedBarcode} decoded. Confirm the product matches the package.`
            : `Barcode ${normalizedBarcode} decoded, but OpenNutrition has no barcode match. Search by name, then select the exact product to link it for future scans.`)
        } catch (error) {
          console.error(error)
          setMessage('That barcode could not be looked up right now. Search by name or try again in a moment.')
        }
      })
      if (sessionId === scannerSessionRef.current) {
        setMessage('Camera ready. Point it at the barcode.')
        setScannerStatus('scanning')
      }
    } catch (error) {
      if (sessionId !== scannerSessionRef.current) return
      releaseCamera()
      if (!attempt && isRetryableCameraError(error)) {
        setScannerStatus('retrying')
        scanTimerRef.current = window.setTimeout(() => initializeScanner(1), 300)
        return
      }
      setScannerStatus('error')
      setMessage(getCameraErrorMessage(error))
    }
  }

  async function search(searchValue = query) {
    try {
      setMessage(pendingBarcode ? `Select the matching food to link barcode ${pendingBarcode}.` : '')
      const found = await searchFoods(searchValue)
      const terms = searchValue.toLowerCase().match(/[a-z0-9]+/g) ?? []
      const savedMatches = savedFoods.filter((food) => terms.every((term) => food.name.toLowerCase().includes(term)))
      const keys = new Set(savedMatches.map(foodResultKey))
      setResults([...savedMatches, ...found.filter((food) => !keys.has(foodResultKey(food)))])
      if (pendingBarcode) setMessage(`Select the matching food to link barcode ${pendingBarcode} for future scans.`)
    } catch (error) { console.error(error); setMessage('Food search is unavailable right now. Please try again in a moment.') }
  }

  async function selectFood(food) {
    const detailedFood = attachFoodBarcode(await loadFoodDetails(food), pendingBarcode)
    await recordFoodUsage(detailedFood)
    setMessage('')
    if (onSelectFood) onSelectFood(detailedFood, meal); else onSave({ ...detailedFood, meal })
  }

  async function toggleVoiceSearch() {
    if (voiceRecorder.isRecording) {
      voiceRecorder.stop()
      if (query.trim()) await search(query)
      return
    }
    stopScanner(false)
    await voiceRecorder.start()
  }

  async function promoteFood(food) {
    try {
      const verified = await verifyFood(food)
      setResults((current) => current?.map((item) => foodResultKey(item) === foodResultKey(food) ? { ...item, ...verified, isVerified: true } : item))
      setMessage(`${food.name} added to verified foods.`)
    } catch (error) { console.error(error); setMessage('That verified food could not be saved right now. Please try again.') }
  }

  function showSaved() {
    stopScanner(false)
    setPendingBarcode('')
    setQuery('')
    setResults(null)
    setMessage('')
    setIsManualEntryOpen(false)
  }

  function toggleManual() {
    stopScanner(false)
    setPendingBarcode('')
    setIsManualEntryOpen((current) => !current)
    setMessage('')
  }

  const listed = results ?? savedFoods

  return (
    <div className="food-log">
      <div aria-label="Meal" className="segmented" role="group">
        {mealOptions.filter((option) => option !== 'Custom').map((option) => <button aria-pressed={meal === option} key={option} onClick={() => setMeal(option)} type="button">{option === 'Snack' ? 'Snacks' : option}</button>)}
      </div>
      <form className="food-search" onSubmit={(event) => { event.preventDefault(); search() }} role="search">
        <input aria-label="Search foods" autoFocus enterKeyHint="search" onChange={(event) => setQuery(event.target.value)} placeholder="Search foods and brands" value={query} />
        <button aria-label="Search" type="submit"><AppIcon name="search" size={20} /></button>
      </form>
      <div className="food-tools">
        <ToolButton active={isScanning} disabled={scannerStatus === 'retrying'} icon="barcode" label={getScannerButtonLabel(scannerStatus)} onClick={isScanning ? stopScanner : startScanner} />
        <ToolButton active={voiceRecorder.isRecording} disabled={voiceRecorder.status === 'requesting'} icon="mic" label={voiceRecorder.isRecording ? `Stop ${formatRecordingTime(voiceRecorder.elapsedSeconds)}` : 'Voice'} onClick={toggleVoiceSearch} />
        <ToolButton active={!isManualEntryOpen && results === null} icon="bookmark" label="Saved" onClick={showSaved} />
        <ToolButton active={isManualEntryOpen} icon="plus" label="Manual" onClick={toggleManual} />
      </div>
      {voiceRecorder.error && <p className="form-message" role="alert">{voiceRecorder.error}</p>}
      {savedError && <p className="form-message" role="alert">{savedError}</p>}
      {isManualEntryOpen && <label className="serving-field">When did you have it?<input onChange={(event) => onEatenAt(event.target.value)} type="time" value={eatenAt} /></label>}
      {isManualEntryOpen && <ManualFoodForm meal={meal} onCancel={() => setIsManualEntryOpen(false)} onSave={onSave} />}
      {isScanning && <div className={`barcode-scanner ${scannerStatus}`}><video autoPlay muted playsInline ref={videoRef} /><p>{message}</p></div>}
      {!isScanning && !isManualEntryOpen && message && <p className="form-message" role="status">{message}</p>}
      {!isManualEntryOpen && results?.length === 0 && !message && <p className="empty-note">Nothing matched. Try fewer words, or add it yourself with Manual.</p>}
      {!isManualEntryOpen && listed.length > 0 && <ul className="food-results">
        {listed.map((food, index) => (
          <li key={`${foodResultKey(food)}-${index}`}>
            <button className="food-result-main" onClick={() => selectFood(food)} type="button">
              <strong>{food.name}{food.isVerified ? ' ✓' : ''}</strong>
              <small>{[food.brand, getCanonicalServing(food).displayLabel].filter(Boolean).join(' · ')}</small>
              <span><b>{food.calories} kcal</b> C {food.carbohydrates} g · P {food.protein} g · F {food.fats} g</span>
            </button>
            <BookmarkButton food={food} isSaved={isSaved(food)} onToggle={toggleSaved} />
            {isFoodCurator && !food.isVerified && <button className="text-button" onClick={() => promoteFood(food)} type="button">Verify</button>}
          </li>
        ))}
      </ul>}
    </div>
  )
}

function ToolButton({ active, disabled, icon, label, onClick }) {
  return <button aria-pressed={active} disabled={disabled} onClick={onClick} type="button"><AppIcon name={icon} size={22} /><span>{label}</span></button>
}

async function waitForVideoElement(videoRef, sessionId, sessionRef) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (sessionId !== sessionRef.current) throw new DOMException('Scanner stopped', 'AbortError')
    if (videoRef.current) return videoRef.current
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  throw new DOMException('Camera preview did not mount', 'AbortError')
}

async function waitForVideoPlayback(video, sessionId, sessionRef) {
  await Promise.race([
    video.play(),
    new Promise((_, reject) => window.setTimeout(() => reject(new DOMException('Camera preview timed out', 'AbortError')), 2500)),
  ])
  if (sessionId !== sessionRef.current) throw new DOMException('Scanner stopped', 'AbortError')
}

function isRetryableCameraError(error) {
  return !['NotAllowedError', 'SecurityError', 'NotFoundError'].includes(error?.name)
}

function getCameraErrorMessage(error) {
  if (['NotAllowedError', 'SecurityError'].includes(error?.name)) return 'Camera permission was denied. Allow camera access in your browser settings, then try again.'
  if (error?.name === 'NotFoundError') return 'No camera was found on this device. Search for the food instead.'
  if (error?.name === 'NotReadableError') return 'The camera is busy in another app. Close it there, then try again.'
  return 'The camera could not start. Try again or search for the food instead.'
}

function getScannerButtonLabel(status) {
  if (status === 'requesting') return 'Allow camera'
  if (status === 'starting' || status === 'retrying') return 'Starting'
  if (status === 'scanning') return 'Stop'
  return 'Scan'
}

function foodResultKey(food) { return String(food.barcode || `${food.name}|${food.brand}|${food.servingSize}`).toLowerCase() }
