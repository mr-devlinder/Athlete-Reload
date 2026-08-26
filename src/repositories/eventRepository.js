// Canonical feature boundary. The legacy adapter remains behind this module
// during the verified dual-write window and can be replaced without touching UI.
export {
  createAssociation,
  createEventTemplate,
  createScheduleEvent,
  deleteAssociation,
  deleteEventTemplate,
  deleteScheduleEvent,
  deleteTournamentWithGames,
  saveTournamentWithGames,
  updateAssociation,
  updateScheduleEvent,
} from '../lib/athleteData'
