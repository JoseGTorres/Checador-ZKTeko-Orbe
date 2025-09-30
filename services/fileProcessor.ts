
import { RawCheckInData, NormalizedCheckInData, ProcessedData, EmployeeData, DailyLog, Incident, DateRange, IncidentSummaryEntry, DetailedLogEntry, Holiday } from '../types';
import { DEFAULT_CONFIG } from '../constants';

// Augment the global scope with libraries loaded from CDNs
declare const XLSX: any;

// --- Native Date Helper Functions (replacing date-fns) ---

/** Formats a date to 'YYYY-MM-DD' safely in the local timezone */
const formatDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};


/** Formats a date to 'HH:mm:ss' */
const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-GB'); // Uses 24-hour format
};

/** Gets the day of the week in Spanish, capitalized */
const formatDayOfWeekSpanish = (date: Date): string => {
    const day = date.toLocaleDateString('es-ES', { weekday: 'long' });
    return day.charAt(0).toUpperCase() + day.slice(1);
};

/** Adds a number of days to a date */
const addDays = (date: Date, days: number): Date => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

/** Creates a Date object by combining a base date with a time string (HH:mm) */
const parseTime = (timeStr: string, baseDate: Date): Date => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const newDate = new Date(baseDate);
    newDate.setHours(hours, minutes, 0, 0);
    return newDate;
};

/** Calculates the difference in minutes between two dates */
const differenceInMinutes = (dateLeft: Date, dateRight: Date): number => {
    return Math.round((dateLeft.getTime() - dateRight.getTime()) / 60000);
};

// --- Column Detection Heuristics ---
const ALIASES = {
    employee: ['name', 'nombre', 'empleado', 'trabajador', 'ac-no.'],
    // Format 1: A single column with date and time
    datetime: ['time', 'fecha y hora', 'datetime', 'fecha/hora', 'fecha hora', 'timestamp', 'date time'],
    // Format 2: Separate columns for date, start, and end times
    date: ['date', 'fecha', 'dia', 'día'],
    startTime: ['start time', 'hora de entrada', 'entrada', 'clock in'],
    endTime: ['end time', 'hora de salida', 'salida', 'clock out'],
};


function findHeader(headers: string[], aliases: string[]): string | null {
    // Prioritize aliases by their order in the array
    for (const alias of aliases) {
        for (const header of headers) {
            if (header.toLowerCase().trim() === alias) {
                return header;
            }
        }
    }
    return null;
}

// --- Data Parsing and Normalization ---

/**
 * Converts an Excel serial number into a JavaScript Date object in the browser's local timezone.
 * This is the definitive solution to prevent "off-by-one-day" errors.
 *
 * @param serial The numeric value from the Excel cell.
 * @returns A Date object representing the local date and time, or null if parsing fails.
 */
function parseExcelSerialDate(serial: number): Date | null {
    // Excel's epoch for the 1900 date system starts on 1899-12-30 for calculations,
    // due to a bug where it incorrectly considers 1900 a leap year.
    // 25569 is the number of days between 1899-12-30 and the JS epoch (1970-01-01).
    // We calculate a UTC-based timestamp first to easily extract date components.
    const utc_days = serial - 25569;
    const utc_value = utc_days * 86400; // Total seconds for the date part

    // Create a temporary UTC date object.
    const date_info = new Date(utc_value * 1000);

    // The fractional part of the serial number represents the time of day.
    const fractional_day = serial - Math.floor(serial);
    const total_seconds_in_day = Math.round(fractional_day * 86400);

    const seconds = total_seconds_in_day % 60;
    const minutes = Math.floor(total_seconds_in_day / 60) % 60;
    const hours = Math.floor(total_seconds_in_day / 3600);

    // Extract the year, month, and day components from our UTC-based calculation.
    const year = date_info.getUTCFullYear();
    const month = date_info.getUTCMonth();
    const day = date_info.getUTCDate();

    // The crucial step: construct a new Date object using these exact components.
    // The `new Date(y, m, d, h, m, s)` constructor interprets these components in the
    // BROWSER'S LOCAL TIMEZONE, which is precisely what's needed to prevent any timezone shifts.
    return new Date(year, month, day, hours, minutes, seconds);
}

/**
 * Parses a date string in "dd/mm/yyyy" format into a local Date object.
 * Also handles optional time component like "dd/mm/yyyy hh:mm:ss".
 * @param dateStr The date string to parse.
 * @returns A Date object or null if the format is incorrect.
 */
const parseDateString_DDMMYYYY = (dateStr: string): Date | null => {
    if (!dateStr || typeof dateStr !== 'string') return null;

    // Matches "dd/mm/yyyy" and optionally "hh:mm:ss" or "hh:mm"
    const match = dateStr.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2}):?(\d{1,2})?)?/);

    if (!match) {
        return null; // Doesn't match the format
    }
    
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1; // JS months are 0-indexed
    const year = parseInt(match[3], 10);

    const hours = match[4] ? parseInt(match[4], 10) : 0;
    const minutes = match[5] ? parseInt(match[5], 10) : 0;
    const seconds = match[6] ? parseInt(match[6], 10) : 0;
    
    // Create a date object using local timezone components.
    const date = new Date(year, month, day, hours, minutes, seconds);

    // Final validation: Ensure components match, catching invalid dates like 31/02/2025.
    // The Date constructor would adjust an invalid date (e.g., Feb 31 becomes Mar 3),
    // so we check if the created date's components still match the input.
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
        console.warn(`Invalid date components provided in string: ${dateStr}`);
        return null;
    }

    return date;
};


function parseDateTime(value: any, date1904: boolean): Date | null {
    // 1. Prioritize parsing strings in dd/mm/yyyy format.
    if (typeof value === 'string') {
        const parsedDate = parseDateString_DDMMYYYY(value.trim());
        if (parsedDate) {
            return parsedDate;
        }
        // Fallback for other string formats like ISO 8601
        const fallbackDate = new Date(value.trim());
        if (!isNaN(fallbackDate.getTime())) {
            return fallbackDate;
        }
    }

    // 2. Handle numeric Excel serial dates.
    if (typeof value === 'number') {
        let serial = value;
        if (date1904) {
            serial += 1462;
        }
        // Sanity check for Excel serials
        if (serial < 1 || serial > 200000) { 
            console.warn("Numeric value is outside the typical Excel date range, ignoring:", serial);
            return null;
        }
        return parseExcelSerialDate(serial);
    }
    
    // 3. If all else fails, log a warning.
    if (value !== null && value !== undefined && value !== '') {
         console.warn("Could not parse value into a valid date:", value);
    }
    return null;
}


async function readFile(file: File): Promise<{ jsonData: RawCheckInData[], date1904: boolean }> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                // We read the workbook properties to detect the date system.
                const workbook = XLSX.read(data, { type: 'array' });
                const date1904 = workbook.Workbook?.Props?.date1904 || false;

                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                // Use `raw: true` to get original Excel values (e.g., serial numbers for dates)
                // This gives us full control over date parsing.
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: true, defval: null });
                resolve({ jsonData: jsonData as RawCheckInData[], date1904 });
            } catch (err) {
                reject(new Error("No se pudo leer o parsear el archivo Excel."));
            }
        };
        reader.onerror = (err) => reject(new Error("Error al leer el archivo."));
        reader.readAsArrayBuffer(file);
    });
}

function normalizeData(rawData: RawCheckInData[], date1904: boolean): NormalizedCheckInData[] {
    if (rawData.length === 0) return [];

    const headers = Object.keys(rawData[0]);
    
    const employeeHeader = findHeader(headers, ALIASES.employee);
    // Format 1 headers
    const datetimeHeader = findHeader(headers, ALIASES.datetime);
    // Format 2 headers
    const dateHeader = findHeader(headers, ALIASES.date);
    const startTimeHeader = findHeader(headers, ALIASES.startTime);
    const endTimeHeader = findHeader(headers, ALIASES.endTime);
    
    if (!employeeHeader) {
        throw new Error(`No se pudo detectar la columna de empleado. Columnas encontradas: [${headers.join(', ')}]`);
    }

    const normalizedRecords: NormalizedCheckInData[] = [];

    // --- Try to parse as Format 1 (Log format with single datetime column, e.g., 'Time') ---
    if (datetimeHeader) {
        rawData.forEach(row => {
            const employeeName = row[employeeHeader!]?.toString().trim();
            if (!employeeName) return;

            const datetimeValue = row[datetimeHeader];
            if (datetimeValue === null || datetimeValue === undefined) return;
            
            // Pass the detected date system flag to the parser.
            const dateTime = parseDateTime(datetimeValue, date1904);

            if (dateTime) {
                normalizedRecords.push({ employee: employeeName, dateTime });
            }
        });
    }
    // --- Else, try to parse as Format 2 (Summary format with Date, Start time, End time) ---
    else if (dateHeader && startTimeHeader && endTimeHeader) {
        rawData.forEach(row => {
            const employeeName = row[employeeHeader!]?.toString().trim();
            if (!employeeName) return;

            const dateValue = row[dateHeader];
            const startTimeValue = row[startTimeHeader];
            const endTimeValue = row[endTimeHeader];
            
            // Allow processing even if some times are missing
            const datePart = parseDateTime(dateValue, date1904);
            if (!datePart) {
                 console.warn("Fecha base inválida:", dateValue, "en la fila:", row);
                 return;
            }
            // Reset time to midnight to represent just the date part, in the local timezone.
            datePart.setHours(0, 0, 0, 0);


            const combineDateTime = (timeValue: any): Date | null => {
                 if (timeValue === null || timeValue === undefined) return null;
                const baseDate = new Date(datePart); // Use a copy
                let timeAsNumber = timeValue;

                // Handle string time values by trying to convert them
                if (typeof timeValue === 'string') {
                    // Check for "hh:mm" or "hh:mm:ss" format
                    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(timeValue)) {
                        const timeParts = timeValue.split(':').map(Number);
                        baseDate.setHours(timeParts[0], timeParts[1], timeParts[2] || 0, 0);
                        return baseDate;
                    }
                    console.warn("Formato de hora en texto no reconocido:", timeValue);
                    return null;
                }
                
                // Handle Excel numeric time values (fraction of a day, e.g., 0.5 = 12:00 PM)
                if (typeof timeAsNumber === 'number' && timeAsNumber >= 0 && timeAsNumber < 1) {
                     const totalSecondsInDay = Math.round(timeAsNumber * 86400);
                     const hours = Math.floor(totalSecondsInDay / 3600);
                     const minutes = Math.floor((totalSecondsInDay % 3600) / 60);
                     const seconds = totalSecondsInDay % 60;
                     baseDate.setHours(hours, minutes, seconds, 0);
                     return baseDate;
                }

                console.warn("Formato de hora no reconocido o inválido:", timeValue);
                return null;
            };

            const startDateTime = combineDateTime(startTimeValue);
            const endDateTime = combineDateTime(endTimeValue);

            if (startDateTime) {
                normalizedRecords.push({ employee: employeeName, dateTime: startDateTime });
            }
            if (endDateTime && endDateTime.getTime() !== startDateTime?.getTime()) {
                normalizedRecords.push({ employee: employeeName, dateTime: endDateTime });
            }
        });
    } 
    // --- If neither format is detected, throw a clear error ---
    else {
        throw new Error(`Columnas requeridas no encontradas. Se necesita: (a) una columna de fecha/hora (ej. 'Time') O (b) tres columnas separadas (ej. 'Date', 'Clock In', 'Clock Out'). Columnas encontradas: [${headers.join(', ')}]`);
    }
    
    // Filter out any nulls that may have been produced during faulty parsing
    return normalizedRecords.filter((item): item is NormalizedCheckInData => !!item);
}


// --- Business Logic ---
function processEmployeeData(records: NormalizedCheckInData[], dateRange: { start: Date, end: Date }, holidays: Holiday[]): EmployeeData {

    const groupedByDate: { [key: string]: Date[] } = {};
    records.forEach(r => {
        const dateKey = formatDateKey(r.dateTime);
        if (!groupedByDate[dateKey]) {
            groupedByDate[dateKey] = [];
        }
        groupedByDate[dateKey].push(r.dateTime);
    });

    const dailyLogs: DailyLog[] = [];
    const name = records[0]?.employee || 'Desconocido';
    const nameLower = name.toLowerCase();
    const summary = { lateness: 0, earlyDepartures: 0, absences: 0, punctuality: 0, onTimeDepartures: 0, incompleteExits: 0, missingEntries: 0, absencesFromLateness: 0 };
    const holidayDates = new Set(holidays.map(h => h.date));
    
    // Iterate through all days in the user-selected range to find absences
    for (let day = new Date(dateRange.start); day <= dateRange.end; day.setDate(day.getDate() + 1)) {
        const dayOfWeek = day.getDay();
        // Skip weekends
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;

        const dateKey = formatDateKey(day);
        
        // --- NEW: Skip processing if it's a justified holiday ---
        if (holidayDates.has(dateKey)) {
            continue;
        }

        const dayRecords = groupedByDate[dateKey];
        const dayOfWeekStr = formatDayOfWeekSpanish(day);
        
        // --- Define Schedules Based on Employee and Day ---
        let expectedEntryTimeStr = DEFAULT_CONFIG.entryTime; // Default '08:00'
        let expectedExitTimeStr = day.getDay() === 5 ? DEFAULT_CONFIG.exitTimeFriday : DEFAULT_CONFIG.exitTime;

        if (nameLower.includes('sergio mendoza')) {
            expectedEntryTimeStr = '08:00';
            expectedExitTimeStr = '14:00';
        } else if (nameLower.includes('yessica avila') || nameLower.includes('cinthia reynoso')) {
            expectedEntryTimeStr = '08:15';
        } else if (nameLower.includes('cecilia gonzalez') || nameLower.includes('adriana hernandez')) {
            expectedEntryTimeStr = '07:15';
            expectedExitTimeStr = '16:00';
        } else if (nameLower.includes('alicia alejo')) {
            expectedExitTimeStr = '15:00';
        } else if (nameLower.includes('guadalupe')) {
            expectedEntryTimeStr = '08:30';
        }

        if (!dayRecords || dayRecords.length === 0) {
            // FIX: Generate a unique ID for the absence incident.
            const totalIncidentsSoFar = dailyLogs.reduce((count, log) => count + log.incidents.length, 0);
            const incident: Incident = { id: `${dateKey}-falta-${totalIncidentsSoFar}`, type: 'Falta', details: 'No se encontraron registros de asistencia para este día.' };
            dailyLogs.push({
                date: dateKey,
                dayOfWeek: dayOfWeekStr,
                entryTime: null,
                exitTime: null,
                incidents: [incident],
            });
            summary.absences++;
            continue;
        }

        dayRecords.sort((a, b) => a.getTime() - b.getTime());
        const incidents: Incident[] = [];

        // FIX: Define createIncident after `incidents` array to ensure unique IDs.
        const createIncident = (type: Incident['type'], details: string): Incident => ({
            id: `${dateKey}-${type.replace(/\s+/g, '-')}-${dailyLogs.flatMap(log => log.incidents).length + incidents.length}`,
            type,
            details,
        });
        
        const entryTime = dayRecords[0];

        // --- NEW: Handle Direct Absence rule first ---
        const directAbsenceThreshold = parseTime('08:31', day);
        const isExemptFromDirectAbsence = 
            nameLower.includes('jose guadalupe') ||
            nameLower.includes('guadalupe') ||
            nameLower.includes('cinthia') ||
            nameLower.includes('yessica');

        if (!isExemptFromDirectAbsence && entryTime > directAbsenceThreshold) {
            incidents.push(createIncident('Falta', `Entrada registrada a las ${formatTime(entryTime)}, después del límite de las 08:31.`));
            summary.absences++;
            dailyLogs.push({
                date: dateKey,
                dayOfWeek: dayOfWeekStr,
                entryTime: formatTime(entryTime),
                exitTime: dayRecords.length > 1 ? formatTime(dayRecords[dayRecords.length - 1]) : 'N/A',
                incidents,
            });
            continue; // Skip other analyses for this day
        }

        // --- Handle "No Check-in" scenario first (first record after noon) ---
        const noCheckInThreshold = parseTime('12:00', day);
        if (dayRecords[0] > noCheckInThreshold) {
            const firstRecordTime = formatTime(dayRecords[0]);
            const lastRecordTime = formatTime(dayRecords[dayRecords.length - 1]);
            
            incidents.push(createIncident('Entrada no registrada', `El primer registro del día fue a las ${firstRecordTime}, no se consideró como entrada.`));
            summary.missingEntries++;
            
            dailyLogs.push({
                date: dateKey,
                dayOfWeek: dayOfWeekStr,
                entryTime: 'N/A',
                exitTime: lastRecordTime,
                incidents,
            });
            continue; // Skip other analyses for this day
        }

        const numRecords = dayRecords.length;
        const exitTime = numRecords > 1 ? dayRecords[numRecords - 1] : null;

        // --- 1. Analyze Entry Time (Punctuality/Lateness) ---
        const expectedEntry = parseTime(expectedEntryTimeStr, day);
        const gracePeriodMinutes = 10;
        const expectedEntryWithGrace = new Date(expectedEntry.getTime() + gracePeriodMinutes * 60000);

        if (entryTime > expectedEntryWithGrace) {
            const minutesLate = differenceInMinutes(entryTime, expectedEntry);
            incidents.push(createIncident('Retardo', `Llegó ${minutesLate} minuto(s) tarde (tolerancia de 10 min aplicada).`));
            summary.lateness++;
        } else {
            const minutesEarly = differenceInMinutes(expectedEntry, entryTime);
            incidents.push(createIncident('Puntualidad', `Llegó a tiempo${minutesEarly > 0 ? ` (${minutesEarly} min antes)` : ''}.`));
            summary.punctuality++;
        }
        
        // --- 2. Analyze Exit Time (Early/On-Time Departure, Incomplete records) ---
        if (exitTime) {
            const expectedExit = parseTime(expectedExitTimeStr, day);
            const departureToleranceMinutes = 10;
            const expectedExitWithTolerance = new Date(expectedExit.getTime() - departureToleranceMinutes * 60000);

            // Case 1: Early Departure (before tolerance window)
            if (exitTime < expectedExitWithTolerance) {
                const minutesEarly = differenceInMinutes(expectedExit, exitTime);
                incidents.push(createIncident('Salida Temprana', `Salió ${minutesEarly} minuto(s) antes.`));
                summary.earlyDepartures++;
            }
            // Case 2: On Time or Late Departure (at or after official exit time)
            else if (exitTime >= expectedExit) {
                const minutesAfter = differenceInMinutes(exitTime, expectedExit);
                incidents.push(createIncident('Salida a Tiempo', `Salió a tiempo${minutesAfter > 0 ? ` (${minutesAfter} min después)` : ''}.`));
                summary.onTimeDepartures++;
            }
            // Case 3: Within tolerance window. No incident is reported, but it counts as an on-time departure for summary purposes.
            else {
                summary.onTimeDepartures++;
            }

            if (numRecords % 2 !== 0) {
                incidents.push(createIncident('Salida Incompleta', `El número de registros (${numRecords}) es impar. Falta una checada.`));
                summary.incompleteExits++;
            }

        } else {
            incidents.push(createIncident('Salida Incompleta', 'Solo se encontró un registro de entrada. Falta checada de salida.'));
            summary.incompleteExits++;
        }

        dailyLogs.push({
            date: dateKey,
            dayOfWeek: dayOfWeekStr,
            entryTime: formatTime(entryTime),
            exitTime: exitTime ? formatTime(exitTime) : 'N/A',
            incidents,
        });
    }

    return { name, dailyLogs, summary };
}

// --- Main Exported Function ---
export async function processFiles(files: File[], range: DateRange, holidays: Holiday[]): Promise<ProcessedData> {
    let allNormalizedData: NormalizedCheckInData[] = [];
    for (const file of files) {
        const { jsonData, date1904 } = await readFile(file);
        const normalized = normalizeData(jsonData, date1904);
        allNormalizedData.push(...normalized);
    }
    
    const userStartDate = new Date(range.startDate + 'T00:00:00');
    const userEndDate = new Date(range.endDate + 'T23:59:59');

    const dateRange = {
        start: userStartDate,
        end: userEndDate,
    };

    const filteredData = allNormalizedData.filter(record =>
        record.dateTime >= dateRange.start && record.dateTime <= dateRange.end
    );

    if (filteredData.length === 0) {
        return { employees: {}, detailedLog: [], incidentSummary: [], dateRange };
    }

    const groupedByEmployee: { [key: string]: NormalizedCheckInData[] } = {};
    filteredData.forEach(r => {
        if (!groupedByEmployee[r.employee]) {
            groupedByEmployee[r.employee] = [];
        }
        groupedByEmployee[r.employee].push(r);
    });

    const employees: Record<string, EmployeeData> = {};
    const detailedLog: DetailedLogEntry[] = [];
    const incidentSummary: IncidentSummaryEntry[] = [];

    Object.keys(groupedByEmployee).forEach(employeeName => {
        const employeeRecords = groupedByEmployee[employeeName];
        const employeeData = processEmployeeData(employeeRecords, dateRange, holidays);
        employees[employeeName] = employeeData;
        
        employeeData.dailyLogs.forEach(log => {
             const incidentsStr = log.incidents.map(i => i.type).join(', ') || 'Ninguna';
             detailedLog.push({
                employee: employeeName,
                date: log.date,
                day: log.dayOfWeek,
                entry: log.entryTime || 'N/A',
                exit: log.exitTime || 'N/A',
                incidents: incidentsStr,
             });
             log.incidents.forEach(incident => {
                 let incidentTime: string | null = null;
                 switch (incident.type) {
                     case 'Retardo':
                     case 'Puntualidad':
                     case 'Falta': // Added for direct absence time
                         incidentTime = log.entryTime;
                         break;
                     case 'Salida Temprana':
                     case 'Salida a Tiempo':
                     case 'Salida Incompleta':
                     case 'Entrada no registrada':
                         incidentTime = log.exitTime;
                         break;
                     default:
                         incidentTime = 'N/A';
                 }
                 incidentSummary.push({
                     id: `${employeeName}-${incident.id}`, // Make ID globally unique
                     employee: employeeName,
                     date: log.date,
                     day: log.dayOfWeek,
                     incidentType: incident.type,
                     details: incident.details,
                     time: incidentTime || 'N/A',
                 });
             });
        });
    });

    detailedLog.sort((a, b) => a.date.localeCompare(b.date) || a.employee.localeCompare(b.employee));
    incidentSummary.sort((a, b) => a.date.localeCompare(b.date) || a.employee.localeCompare(b.employee));


    return { employees, detailedLog, incidentSummary, dateRange };
}