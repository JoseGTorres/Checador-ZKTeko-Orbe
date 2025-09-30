
import { ProcessedData, EmployeeData } from '../types';

// Augment the global scope with libraries loaded from CDNs
declare const XLSX: any;
declare const jspdf: any;

const getTimestampForFilename = (): string => {
    const now = new Date();
    const day = now.getDate().toString().padStart(2, '0');
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const year = now.getFullYear().toString().slice(-2); // aa
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    return `${day}${month}${year}${hours}${minutes}`;
};

const formatDateForExport = (dateString: string): string => {
    // Input is 'YYYY-MM-DD'
    const parts = dateString.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`; // Return 'DD/MM/YYYY'
    }
    return dateString; // Fallback
};


export function exportToExcel(data: ProcessedData) {
    // Hoja 1: Resumen de Incidencias con estado de justificación
    const incidentDataForSheet = data.incidentSummary.map(inc => ({
        'Empleado': inc.employee,
        'Fecha': formatDateForExport(inc.date),
        'Día': inc.day,
        'Tipo de Incidencia': inc.incidentType,
        'Detalles': inc.details,
        'Justificado': inc.justified ? 'Sí' : 'No',
        'Motivo de Justificación': inc.justificationReason || '',
    }));
    const incidentSheet = XLSX.utils.json_to_sheet(incidentDataForSheet);

    // Hoja 2: Detalle de Checadas
     const detailedLogForSheet = data.detailedLog.map(log => ({
        'Empleado': log.employee,
        'Fecha': formatDateForExport(log.date),
        'Día': log.day,
        'Entrada': log.entry,
        'Salida': log.exit,
        'Incidencias': log.incidents,
    }));
    const detailedSheet = XLSX.utils.json_to_sheet(detailedLogForSheet);

    // Hoja 3: Empleados con Faltas
    const employeesWithAbsences = Object.values(data.employees)
        .filter(emp => emp.summary.absences > 0)
        .sort((a, b) => b.summary.absences - a.summary.absences) // Sort by most absences
        .map(emp => ({
            'Empleado': emp.name,
            'Total de Faltas': emp.summary.absences,
            'Faltas por Retardos': emp.summary.absencesFromLateness,
        }));

    const absencesSheet = XLSX.utils.json_to_sheet(employeesWithAbsences);

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, incidentSheet, 'Resumen de Incidencias');
    XLSX.utils.book_append_sheet(workbook, detailedSheet, 'Detalle de Checadas');
    if (employeesWithAbsences.length > 0) {
        XLSX.utils.book_append_sheet(workbook, absencesSheet, 'Empleados con Faltas');
    }

    const timestamp = getTimestampForFilename();
    XLSX.writeFile(workbook, `Reporte_de_Asistencia_${timestamp}.xlsx`);
}


export function exportToPdf(data: ProcessedData) {
    const { jsPDF } = jspdf;
    const doc = new jsPDF();
    const employees = Object.values(data.employees).sort((a, b) => a.name.localeCompare(b.name));
    
    const formatDateForPdf = (date: Date): string => {
        return date.toLocaleDateString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const startDate = formatDateForPdf(data.dateRange.start);
    const endDate = formatDateForPdf(data.dateRange.end);

    doc.setFontSize(18);
    doc.text('Reporte Detallado de Incidencias', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Periodo: ${startDate} - ${endDate}`, 14, 29);

    let y = 45;

    const negativeIncidentTypes = new Set(['Falta', 'Falta de Checada', 'Retardo', 'Salida Temprana', 'Salida Incompleta']);

    employees.forEach((employee: EmployeeData) => {
        const incidentsToReport = data.incidentSummary.filter(inc => 
            inc.employee === employee.name && 
            negativeIncidentTypes.has(inc.incidentType)
        );

        if (incidentsToReport.length === 0) return; // Skip employees with no relevant incidents to report

        // Calculate needed space more dynamically
        let neededSpace = 25; // Header space
        incidentsToReport.forEach(inc => {
            neededSpace += 8; // Approx height per row
            if (inc.justified && inc.justificationReason) {
                neededSpace += 4; // Extra space for reason
            }
        });

        if (y + neededSpace > 280) { // Check if content fits on the page
            doc.addPage();
            y = 20;
        }
        
        // --- Employee Name and Summary ---
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(employee.name, 14, y);
        y += 6;

        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.setTextColor(100);
        const summary = employee.summary;
        const summaryText = [
            `Faltas: ${summary.absences}`,
            `Retardos: ${summary.lateness}`,
            `Sal. Tempranas: ${summary.earlyDepartures}`,
            `Sal. Incompletas: ${summary.incompleteExits}`
        ].join('  |  ');
        doc.text(`Resumen del Periodo (no justificado): ${summaryText}`, 14, y);
        y += 10;
        doc.setTextColor(0);

        // --- Table Section ---
        doc.setFontSize(11);
        doc.setFont(undefined, 'bold');
        doc.text('Detalle de Incidencias:', 14, y);
        y += 6;


        const tableBody = incidentsToReport.map(inc => {
            let details = inc.details;
            if (inc.justified && inc.justificationReason) {
                details += ` (Justificado: ${inc.justificationReason})`;
            }
            return [
                formatDateForExport(inc.date),
                inc.time || 'N/A',
                inc.incidentType,
                details,
            ];
        });

        (doc as any).autoTable({
            startY: y,
            head: [['Fecha', 'Hora', 'Tipo de Incidencia', 'Detalles']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [71, 85, 105], fontSize: 9 }, // slate-600
            styles: { fontSize: 8 },
            columnStyles: {
                0: { cellWidth: 20 }, // Fecha
                1: { cellWidth: 18 }, // Hora
                2: { cellWidth: 38 }, // Tipo de Incidencia
                3: { cellWidth: 'auto' }, // Detalles
            },
            didParseCell: function (data: any) {
                const incident = incidentsToReport[data.row.index];
                if (incident && incident.justified) {
                    data.cell.styles.textColor = '#888888'; // gray
                    data.cell.styles.fontStyle = 'italic';
                }
            }
        });

        y = (doc as any).lastAutoTable.finalY + 15;
    });

    const timestamp = getTimestampForFilename();
    doc.save(`Reporte_Detallado_Incidencias_${timestamp}.pdf`);
}

export function exportSummaryPdf(data: ProcessedData) {
    const { jsPDF } = jspdf;
    const doc = new jsPDF();

    const employees = Object.values(data.employees)
        .sort((a, b) => b.summary.absences - a.summary.absences); // Sort by most absences

    const formatDateForPdf = (date: Date): string => date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const startDate = formatDateForPdf(data.dateRange.start);
    const endDate = formatDateForPdf(data.dateRange.end);

    doc.setFontSize(18);
    doc.text('Resumen de Asistencia por Empleado', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Periodo: ${startDate} - ${endDate}`, 14, 29);

    const tableBody = employees.map(emp => {
        const s = emp.summary;
        return [
            emp.name,
            s.absences,
            s.lateness,
            s.earlyDepartures,
            s.incompleteExits,
            s.missingEntries,
        ];
    });

    (doc as any).autoTable({
        startY: 40,
        head: [['Empleado', 'Faltas', 'Retardos', 'Sal. Tempranas', 'Sal. Incompletas', 'Entr. no Reg.']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [71, 85, 105], fontSize: 9 },
        styles: { fontSize: 8 },
        columnStyles: {
            0: { cellWidth: 'auto' }, // Empleado
        }
    });

    const timestamp = getTimestampForFilename();
    doc.save(`Reporte_Resumen_Asistencia_${timestamp}.pdf`);
}

export function exportDashboardPdf(data: ProcessedData) {
    const { jsPDF } = jspdf;
    const doc = new jsPDF();
    const employees = Object.values(data.employees);

    // Calculate totals
    const totals = {
        absences: 0, lateness: 0, earlyDepartures: 0,
        incompleteExits: 0, missingEntries: 0, punctuality: 0, onTimeDepartures: 0
    };

    employees.forEach(emp => {
        totals.absences += emp.summary.absences;
        totals.lateness += emp.summary.lateness;
        totals.earlyDepartures += emp.summary.earlyDepartures;
        totals.incompleteExits += emp.summary.incompleteExits;
        totals.missingEntries += emp.summary.missingEntries;
        totals.punctuality += emp.summary.punctuality;
        totals.onTimeDepartures += emp.summary.onTimeDepartures;
    });

    const totalIncidents = Object.values(totals).reduce((sum, count) => sum + count, 0);

    const getPercentage = (count: number) => {
        return totalIncidents > 0 ? ((count / totalIncidents) * 100).toFixed(1) + '%' : '0.0%';
    };
    
    const formatDateForPdf = (date: Date): string => date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const startDate = formatDateForPdf(data.dateRange.start);
    const endDate = formatDateForPdf(data.dateRange.end);

    doc.setFontSize(18);
    doc.text('Dashboard General de Asistencia', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Periodo: ${startDate} - ${endDate}`, 14, 29);
    doc.text(`Total de Empleados Analizados: ${employees.length}`, 14, 36);
    
    const tableData = [
        { type: 'Faltas', count: totals.absences },
        { type: 'Retardos', count: totals.lateness },
        { type: 'Salidas Tempranas', count: totals.earlyDepartures },
        { type: 'Salidas Incompletas', count: totals.incompleteExits },
        { type: 'Entradas no Registradas', count: totals.missingEntries },
        { type: 'Puntualidad', count: totals.punctuality },
        { type: 'Salidas a Tiempo', count: totals.onTimeDepartures }
    ];

    const tableBody = tableData.map(item => [item.type, item.count.toString(), getPercentage(item.count)]);
    
    (doc as any).autoTable({
        startY: 50,
        head: [['Tipo de Incidencia', 'Cantidad Total', 'Porcentaje del Total']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [71, 85, 105] }, // slate-600
    });

    const timestamp = getTimestampForFilename();
    doc.save(`Reporte_Dashboard_Asistencia_${timestamp}.pdf`);
}
