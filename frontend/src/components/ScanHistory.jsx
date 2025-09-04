// frontend/src/components/ScanHistory.jsx
import React from 'react';
import { DocumentArrowDownIcon, CalendarIcon, TrashIcon } from '@heroicons/react/24/outline';

const RunningSpinner = () => (
    <span className="animate-spin h-3 w-3 mr-1.5 rounded-full border-b-2 border-current"></span>
);

export default function ScanHistory({ scans, onSelectScan, onDownloadPdf, selectedScanId, onDeleteScan }) {
  const formatDate = (dateString, fallbackText = 'N/A') => {
    if (!dateString || new Date(dateString).getFullYear() < 2000) return fallbackText;
    return new Date(dateString).toLocaleString();
  };

  const formatScanType = (scan) => {
    if (scan.scanType === 'openvas') {
        return `OpenVAS (${scan.subScanType})`;
    }
    if (scan.scanType === 'nmap') {
        switch (scan.subScanType) {
            case 'default': return 'Default Scan (No Flags)';
            case '-sS': return 'TCP SYN Stealth Scan (-sS)';
            case '-sT': return 'TCP Connect Scan (-sT)';
            case '-sU': return 'UDP Scan (-sU)';
            case '-sA': return 'TCP ACK Scan (-sA)';
            case '-sF': return 'TCP FIN Scan (-sF)';
            case '-sN': return 'TCP Null Scan (-sN)';
            case '-sX': return 'TCP Xmas Scan (-sX)';
            case '-sn': return 'Ping Scan (No Ports) (-sn)';
            case '-sV': return 'Service Version Detection (-sV)';
            case '-O': return 'OS Detection (-O)';
            case '-sC': return 'Default Script Scan (-sC)';
            case '-A': return 'Aggressive Scan (-A)';
            default: return `Nmap ${scan.subScanType}`;
        }
    }
    return `${scan.scanType} - ${scan.subScanType}`;
  };

  const getStatusBadge = (scan) => {
    const statusColors = {
      'pending': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-200',
      'running': 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-200',
      'completed': 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-200',
      'failed': 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-200',
      'scheduled': 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-200',
      'cancelled': 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
    };
    const statusText = scan.status.charAt(0).toUpperCase() + scan.status.slice(1);
    return (
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[scan.status] || ''}`}>
        {scan.status === 'running' && <RunningSpinner />}
        {statusText}
      </span>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
        <thead className="bg-gray-50 dark:bg-gray-800">
          <tr>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Scan Type & Target</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Status</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Start Time</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">End Time</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Next Run</th>
            <th scope="col" className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800/50">
          {scans.map((scan) => (
            <tr
              key={scan._id}
              onClick={() => scan.status === 'completed' && onSelectScan(scan._id)}
              className={`transition-colors ${scan.status === 'completed' ? 'cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700' : ''} ${selectedScanId === scan._id ? 'bg-blue-100/50 dark:bg-blue-900/20' : ''}`}
            >
              <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                <div>{formatScanType(scan)}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{scan.target}</div>
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm">{getStatusBadge(scan)}</td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500 dark:text-gray-300">{formatDate(scan.startTime)}</td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500 dark:text-gray-300">
                {['completed', 'failed', 'cancelled'].includes(scan.status) ? formatDate(scan.endTime) : 'In Progress'}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500 dark:text-gray-300">
                {scan.isScheduled && scan.schedule?.nextRun && scan.status === 'scheduled' && scan.schedule?.isActive === true ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarIcon className="h-4 w-4" />
                    {formatDate(scan.schedule.nextRun)}
                  </span>
                ) : 'N/A'}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-center text-sm font-medium">
                {/* --- FIX IS HERE: ADDED justify-center --- */}
                <div className="flex items-center justify-center gap-x-2">
                    {scan.status === 'completed' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onDownloadPdf(scan._id); }}
                        className="rounded-full p-2 text-gray-500 transition hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-600"
                        title="Download PDF"
                      >
                        <DocumentArrowDownIcon className="h-5 w-5" />
                      </button>
                    )}
                    <button
                        onClick={(e) => { e.stopPropagation(); onDeleteScan(scan._id); }}
                        className="rounded-full p-2 text-red-500 transition hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-900/30"
                        title={['pending', 'running'].includes(scan.status) ? 'Cancel and Delete Scan' : 'Delete Scan History'}
                    >
                        <TrashIcon className="h-5 w-5" />
                    </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}