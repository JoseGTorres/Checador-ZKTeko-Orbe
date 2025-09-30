
// Fix: Added the missing Configuration interface.
export interface Configuration {
    entryTime: string;
    exitTime: string;
    exitTimeFriday: string;
}

export interface DateRange {
    startDate: string;
    endDate: string;
}

export interface Holiday {
    date: string;
    reason: string;
}

export interface RawCheckInData {
    [key: string]: any;
}

export interface NormalizedCheckInData {
    employee: string;
    dateTime: Date;
}

export interface DailyLog {
    date: string;
    dayOfWeek: string;
    entryTime: string | null;
    exitTime: string | null;
    incidents: Incident[];
}

export interface Incident {
    id: string;
    type: 'Retardo' | 'Salida Temprana' | 'Falta' | 'Falta de Checada' | 'Puntualidad' | 'Salida a Tiempo' | 'Salida Incompleta' | 'Entrada no registrada';
    details: string;
}

export interface EmployeeData {
    name: string;
    dailyLogs: DailyLog[];
    summary: {
        lateness: number;
        earlyDepartures: number;
        absences: number;
        punctuality: number;
        onTimeDepartures: number;
        incompleteExits: number;
        missingEntries: number;
        absencesFromLateness: number;
    };
}

export interface DetailedLogEntry {
    employee: string;
    date: string;
    day: string;
    entry: string;
    exit: string;
    incidents: string;
}

export interface IncidentSummaryEntry {
    id: string;
    employee: string;
    date: string;
    day: string;
    incidentType: string;
    details: string;
    time?: string;
    justified?: boolean;
    justificationReason?: string;
}


export interface ProcessedData {
    employees: Record<string, EmployeeData>;
    detailedLog: DetailedLogEntry[];
    incidentSummary: IncidentSummaryEntry[];
    dateRange: { start: Date; end: Date };
}
