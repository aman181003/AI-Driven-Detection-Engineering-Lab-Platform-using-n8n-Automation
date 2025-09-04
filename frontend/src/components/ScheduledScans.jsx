// frontend/src/components/ScheduledScans.jsx
import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { ClockIcon, CalendarIcon, TrashIcon } from '@heroicons/react/24/outline';
import Button from './ui/Button';
import Spinner from './ui/Spinner';

const ScheduledScans = forwardRef(({ token, onRefresh }, ref) => {
    const [scheduledScans, setScheduledScans] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchScheduledScans = async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/scheduled-scans', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Failed to fetch scheduled scans');
            const data = await response.json();
            setScheduledScans(data);
        } catch (error) {
            console.error('Error fetching scheduled scans:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useImperativeHandle(ref, () => ({
        fetchScheduledScans
    }));

    useEffect(() => {
        fetchScheduledScans();
        const intervalId = setInterval(fetchScheduledScans, 10000);
        return () => clearInterval(intervalId);
    }, [token]);

    const handleCancelScan = async (scanId) => {
        if (!window.confirm('Are you sure you want to cancel this entire scheduled scan series?')) return;
        try {
            const response = await fetch(`/api/scheduled-scans/${scanId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Failed to cancel scan series');
            await fetchScheduledScans();
            if (onRefresh) onRefresh();
        } catch (error) {
            alert('Failed to cancel scheduled scan series.');
            console.error('Cancellation error:', error);
        }
    };

    const formatNextRun = (schedule) => {
        if (!schedule || !schedule.nextRun) return 'N/A';
        return new Date(schedule.nextRun).toLocaleString();
    };

    const formatScanType = (scan) => {
        if (scan.scanType === 'openvas') {
            return `OpenVAS (${scan.subScanType})`;
        }
        // --- FIX: UPDATED LABELS AND ADDED DEFAULT CASE ---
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
    
    const getStatusBadge = (status) => {
        const statusColors = {
            'scheduled': 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-200',
        };
        const statusText = status.charAt(0).toUpperCase() + status.slice(1);
        return (
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[status] || ''}`}>
            {statusText}
          </span>
        );
    };

    const formatScheduleText = (schedule) => {
        if (!schedule) return 'N/A';
        if (schedule.type === 'fixed') {
            return schedule.interval.charAt(0).toUpperCase() + schedule.interval.slice(1);
        }
        if (schedule.type === 'custom' && schedule.interval) {
            const { days = 0, hours = 0, minutes = 0 } = schedule.interval;
            const parts = [];
            if (days > 0) parts.push(`${days} day(s)`);
            if (hours > 0) parts.push(`${hours} hour(s)`);
            if (minutes > 0) parts.push(`${minutes} minute(s)`);
            if (parts.length === 0) return 'One-time';
            return `Every ${parts.join(', ')}`;
        }
        return 'N/A';
    };

    if (isLoading) {
        return <div className="flex justify-center py-8"><Spinner /></div>;
    }

    if (scheduledScans.length === 0) {
        return (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <ClockIcon className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No active scheduled scan series found.</p>
                <p className="text-sm">Create a new scan and enable scheduling to see them here.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-medium">Active Scheduled Scan Series</h3>
            <div className="space-y-3">
                {scheduledScans.map((scan) => (
                    <div key={scan._id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-white dark:bg-gray-800/50">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    {getStatusBadge(scan.status)}
                                    <span className="text-sm text-gray-500 dark:text-gray-400">
                                        Created: {new Date(scan.createdAt).toLocaleDateString()}
                                    </span>
                                </div>
                                <h4 className="font-medium text-gray-900 dark:text-white">
                                    {formatScanType(scan)} on {scan.target}
                                </h4>
                                <div className="mt-2 space-y-1 text-sm text-gray-600 dark:text-gray-300">
                                    <div className="flex items-center gap-2">
                                        <CalendarIcon className="h-4 w-4" />
                                        <span>Next run: {formatNextRun(scan.schedule)}</span>
                                    </div>
                                    <div>
                                        Schedule: {formatScheduleText(scan.schedule)}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={() => handleCancelScan(scan._id)} className="text-red-600 hover:text-red-700 border-red-300 hover:border-red-400 dark:bg-red-900/20 dark:border-red-700 dark:hover:bg-red-800/30">
                                    <TrashIcon className="h-4 w-4" />
                                    Cancel Series
                                </Button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
});

export default ScheduledScans;