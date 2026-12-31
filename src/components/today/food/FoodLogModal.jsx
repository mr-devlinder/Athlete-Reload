import { useEffect, useRef, useState } from 'react'
import { formatRecordingTime, useAudioRecorder } from '../../../hooks/useAudioRecorder'
import {
  findFoodByBarcode,
  getFoodCuratorStatus,
  loadFoodDetails,
  loadSavedFoods,
  recordFoodUsage,
  removeSavedFood,
  saveFood,
  searchFoods,
  verifyFood,
} from '../../../lib/foodApi'
import { attachFoodBarcode, normalizeFoodBarcode } from '../../../lib/foodBarcode'
import { getCanonicalServing } from '../../../lib/foodServing'
import { mealOptions } from '../../../lib/nutrition'
import { AppIcon } from '../../ui/AppIcon'
import { ManualFoodForm } from './ManualFoodForm'

export function FoodLogModal({ eatenAt, initialMeal, onClose, onEatenAt, onSave, onSelectFood }) {
  const [meal, setMeal] = useState(initialMeal)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')
  const [scannerStatus, setScannerStatus] = useState('idle')
  const [pendingBarcode, setPendingBarcode] = useState('')
  const [isManualEntryOpen, setIsManualEntryOpen] = useState(false)
  const [savedFoods, setSavedFoods] = useState([])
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
    Promise.all([loadSavedFoods(), getFoodCuratorStatus()]).then(([foods, isCurator]) => { setSavedFoods(foods); setIsFoodCurator(isCurator) }).catch(() => {})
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

  function closeModal() {
    stopScanner(false)
    onClose()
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

  async function toggleSaved(food) {
    try {
      if (food.isSaved) {
        await removeSavedFood(food.savedFoodId)
        setSavedFoods((current) => current.filter((item) => item.savedFoodId !== food.savedFoodId))
        setResults((current) => current.map((item) => item.savedFoodId === food.savedFoodId ? { ...item, isSaved: false, savedFoodId: undefined } : item))
      } else {
        const saved = await saveFood(food)
        setSavedFoods((current) => [saved, ...current.filter((item) => foodResultKey(item) !== foodResultKey(saved))])
        setResults((current) => current.map((item) => foodResultKey(item) === foodResultKey(food) ? saved : item))
      }
    } catch (error) { console.error(error); setMessage('That saved food could not be updated right now. Please try again.') }
  }

  async function promoteFood(food) {
    try {
      const verified = await verifyFood(food)
      setResults((current) => current.map((item) => foodResultKey(item) === foodResultKey(food) ? { ...item, ...verified, isVerified: true } : item))
      setMessage(`${food.name} added to verified foods.`)
    } catch (error) { console.error(error); setMessage('That verified food could not be saved right now. Please try again.') }
  }

  return <div className="modal-backdrop" onClick={closeModal}><section className="food-log-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true"><div className="schedule-header"><div className="food-meal-select-wrap"><span>Log food to</span><label><select value={meal} onChange={(event) => setMeal(event.target.value)}>{mealOptions.filter((option) => option !== 'Custom').map((option) => <option key={option} value={option}>{option === 'Snack' ? 'Snacks' : option}</option>)}</select><Icon name="chevron" /></label></div><button className="ghost-close" onClick={closeModal} type="button">Close</button></div><div className="food-modal-search"><Icon name="search" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && search()} placeholder="Search foods, brands, and flavors..." /><button aria-label="Search" onClick={() => search()} type="button"><Icon name="search" /></button></div><div className="food-modal-actions"><button disabled={scannerStatus === 'retrying'} onClick={isScanning ? stopScanner : startScanner} type="button"><Icon name="barcode" />{getScannerButtonLabel(scannerStatus)}</button><button disabled={voiceRecorder.status === 'requesting'} onClick={toggleVoiceSearch} type="button"><Icon name="mic" />{voiceRecorder.isRecording ? `Stop (${formatRecordingTime(voiceRecorder.elapsedSeconds)})` : voiceRecorder.status === 'requesting' ? 'Waiting...' : 'Voice Search'}</button><button onClick={() => { setPendingBarcode(''); setQuery(''); setResults(savedFoods); setMessage(''); setIsManualEntryOpen(false) }} type="button"><Icon name="bookmark" />Saved Foods</button><button className={isManualEntryOpen ? 'active' : ''} onClick={() => { stopScanner(false); setPendingBarcode(''); setIsManualEntryOpen((current) => !current); setMessage('') }} type="button"><Icon name="plus" />Manual Add</button></div>{voiceRecorder.isRecording && <p className="recording-indicator" role="status"><span aria-hidden="true" />Recording {formatRecordingTime(voiceRecorder.elapsedSeconds)}</p>}{voiceRecorder.error && <p className="form-message">{voiceRecorder.error}</p>}{isManualEntryOpen && <label className="serving-field">When did you have it?<input onChange={(event) => onEatenAt(event.target.value)} type="time" value={eatenAt} /></label>}{isManualEntryOpen && <ManualFoodForm meal={meal} onCancel={() => setIsManualEntryOpen(false)} onSave={onSave} />}{isScanning && <div className={`barcode-scanner ${scannerStatus}`}><video autoPlay ref={videoRef} muted playsInline /><p>{message}</p></div>}{!isScanning && !isManualEntryOpen && message && <p className="form-message">{message}</p>}{!isManualEntryOpen && results.length > 0 && <div className="food-results">{results.map((food, index) => <FoodResult food={food} isCurator={isFoodCurator} key={`${foodResultKey(food)}-${index}`} onPromote={promoteFood} onSave={toggleSaved} onSelect={selectFood} />)}</div>}</section></div>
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
  if (status === 'requesting') return 'Waiting for Permission'
  if (status === 'starting') return 'Starting Camera'
  if (status === 'retrying') return 'Retrying Camera'
  if (status === 'scanning') return 'Stop Scan'
  return 'Barcode Scan'
}

function FoodResult({ food, isCurator, onPromote, onSave, onSelect }) {
  const servingMeta = getCanonicalServing(food).displayLabel
  return <div className="food-result-row"><button className="food-result-main" onClick={() => onSelect(food)} type="button"><span className="food-result-heading"><strong>{food.name}{food.isVerified ? ' ✓' : ''}</strong>{food.brand && <small>{food.brand}</small>}</span><span className="food-result-serving">{servingMeta}</span><em><b>{food.calories} kcal</b><span>P {food.protein}g</span><span>C {food.carbohydrates}g</span><span>F {food.fats}g</span></em></button><div className="food-result-actions"><button onClick={() => onSave(food)} type="button">{food.isSaved ? 'Saved' : 'Save'}</button>{isCurator && !food.isVerified && <button onClick={() => onPromote(food)} type="button">Verify</button>}</div></div>
}

function foodResultKey(food) { return String(food.barcode || `${food.name}|${food.brand}|${food.servingSize}`).toLowerCase() }

export function Icon({ name }) {
  return <AppIcon name={name} size={20} />
}
