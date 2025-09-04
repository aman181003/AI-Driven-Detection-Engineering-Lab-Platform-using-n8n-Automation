
// frontend/src/Dashboard.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {DocumentMagnifyingGlassIcon,SunIcon,MoonIcon, ArrowLeftOnRectangleIcon, ClockIcon,ChevronDownIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../hooks/useTheme';

import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import ScanHistory from '../components/ScanHistory';
import MarkdownViewer from '../components/MarkdownViewer';
import ScheduledScans from '../components/ScheduledScans';

const IconButton = ({ onClick, children, ariaLabel }) => (
    <button onClick={onClick} aria-label={ariaLabel} className="rounded-full p-2 text-gray-500 transition hover:bg-gray-200 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200">
        {children}
    </button>
);

export default function Dashboard() {
    const [scans, setScans] = useState([]);
    const [selectedScanId, setSelectedScanId] = useState(null);
    const [markdownContent, setMarkdownContent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingList, setIsLoadingList] = useState(false);
    const [isLoadingContent, setIsLoadingContent] = useState(false);
    const [error, setError] = useState('');
    const scheduledScansRef = useRef(null);
    const reportRef = useRef(null);
    const pollingTimeout = useRef(null);
    const [selectedScanType, setSelectedScanType] = useState('');
    const [selectedSubOption, setSelectedSubOption] = useState('');
    const [isHistoryOpen, setIsHistoryOpen] = useState(true);

    const [scanOptions] = useState({
        nmap: {
            label: 'Nmap Scan',
            subOptions: [
                { value: 'default', label: 'Default Scan (No Flags)' },
                { value: '-sS', label: 'TCP SYN Stealth Scan (-sS)' },
                { value: '-sT', label: 'TCP Connect Scan (-sT)' },
                { value: '-sU', label: 'UDP Scan (-sU)' },
                { value: '-sA', label: 'TCP ACK Scan (-sA)' },
                { value: '-sF', label: 'TCP FIN Scan (-sF)' },
                { value: '-sN', label: 'TCP Null Scan (-sN)' },
                { value: '-sX', label: 'TCP Xmas Scan (-sX)' },
                { value: '-sn', label: 'Ping Scan (No Ports) (-sn)' },
                { value: '-sV', label: 'Service Version Detection (-sV)' },
                { value: '-O', label: 'OS Detection (-O)' },
                { value: '-sC', label: 'Default Script Scan (-sC)' },
                { value: '-A', label: 'Aggressive Scan (-A)' },
            ]
        },
        openvas: {
            label: 'OpenVAS Scan',
            subOptions: [
                { value: 'Full and Fast', label: 'Full and Fast' },
                { value: 'Full and Very Deep', label: 'Full and Very Deep' },
                { value: 'Full and Very Deep Ultimate', label: 'Full and Very Deep Ultimate' },
                { value: 'Host Discovery', label: 'Host Discovery' },
                { value: 'System Discovery', label: 'System Discovery' },
            ]
        }
    });

    const [isScheduled, setIsScheduled] = useState(false);
    const [scheduleType, setScheduleType] = useState('fixed');
    const [scheduleInterval, setScheduleInterval] = useState('daily');
    const [customInterval, setCustomInterval] = useState({ days: 0, hours: 0, minutes: 1 });
    const scheduleOptions = { fixed: [ { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' } ] };
    const navigate = useNavigate();
    const { theme, toggleTheme } = useTheme();
    const token = localStorage.getItem('token');

    const handleAuthError = useCallback((err) => {
        if (err.message.includes('401')) {
            localStorage.removeItem('token');
            navigate('/');
        } else {
            setError(err.message);
        }
    }, [navigate]);

    const fetchScans = useCallback(async () => {
        setError('');
        try {
            const response = await fetch('/api/scans', { headers: { 'Authorization': `Bearer ${token}` } });
            if (response.status === 401) throw new Error('401 Unauthorized');
            if (!response.ok) throw new Error('Failed to fetch scans.');
            const data = await response.json();
            setScans(data);
        } catch (err) {
            handleAuthError(err);
        }
    }, [token, handleAuthError]);

    useEffect(() => {
        const hasActiveJobs = scans.some(scan =>
            ['pending', 'running'].includes(scan.status) ||
            (scan.isScheduled && scan.status === 'scheduled' && scan.schedule?.isActive === true)
        );
        if (pollingTimeout.current) clearTimeout(pollingTimeout.current);
        if (hasActiveJobs) {
            pollingTimeout.current = setTimeout(fetchScans, 5000);
        }
        return () => {
            if (pollingTimeout.current) clearTimeout(pollingTimeout.current);
        };
    }, [scans, fetchScans]);

    const fetchScanContent = useCallback(async (scanId) => {
        setIsLoadingContent(true); setMarkdownContent(''); setError('');
        try {
            const response = await fetch(`/api/scans/${scanId}/report`, { headers: { 'Authorization': `Bearer ${token}` } });
            if (response.status === 401) throw new Error('401 Unauthorized');
            if (!response.ok) throw new Error('Failed to load scan report.');
            const data = await response.json();
            setMarkdownContent(data.markdownReport);
        } catch (err) { handleAuthError(err); } 
        finally { setIsLoadingContent(false); }
    }, [token, handleAuthError]);

    useEffect(() => {
        setIsLoadingList(true);
        fetchScans().finally(() => setIsLoadingList(false));
    }, [fetchScans]);

    useEffect(() => {
        if (selectedScanId) {
            fetchScanContent(selectedScanId);
            reportRef.current?.scrollIntoView({ behavior: 'smooth' });
        } else {
            setMarkdownContent('');
        }
    }, [selectedScanId, fetchScanContent]);
    
    useEffect(() => { setSelectedSubOption(''); }, [selectedScanType]);

    const handleNewScan = async (e) => {
        e.preventDefault();
        setIsSubmitting(true); setError('');
        const target = e.target.target.value;
        if (!selectedScanType || !selectedSubOption) {
            setError('Please select both a scan type and a specific option.');
            setIsSubmitting(false); return;
        }
        try {
            const scanData = { target, scanType: selectedScanType, subScanType: selectedSubOption, isScheduled, schedule: isScheduled ? { type: scheduleType, interval: scheduleType === 'fixed' ? scheduleInterval : customInterval } : null };
            const response = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(scanData) });
            if (response.status === 401) throw new Error('401 Unauthorized');
            if (!response.ok) throw new Error(await response.text() || 'Failed to start scan.');
            await fetchScans();
            if (scheduledScansRef.current) scheduledScansRef.current.fetchScheduledScans();
        } catch (err) { handleAuthError(err); }
        finally { setIsSubmitting(false); }
    };
    
    // --- FIX: ADDED DELETE/CANCEL SCAN HANDLER ---
    const handleDeleteScan = async (scanId) => {
        const scanToDelete = scans.find(s => s._id === scanId);
        const isRunning = ['pending', 'running'].includes(scanToDelete?.status);
        const confirmMessage = isRunning
            ? 'Are you sure you want to cancel this running scan? It will be permanently deleted.'
            : 'Are you sure you want to delete this scan history entry? This action cannot be undone.';

        if (!window.confirm(confirmMessage)) return;

        try {
            const response = await fetch(`/api/scans/${scanId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.status === 401) throw new Error('401 Unauthorized');
            if (!response.ok) throw new Error('Failed to delete scan.');
            
            // If the deleted scan was being viewed, clear the viewer
            if (selectedScanId === scanId) {
                setSelectedScanId(null);
            }
            
            // Refresh the scan list to remove the deleted item
            await fetchScans();
        } catch (err) {
            handleAuthError(err);
        }
    };
    
    const handleDownloadPdf = async (scanId) => {
      try {
        const res = await fetch(`/api/scans/${scanId}/report-pdf`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 401) throw new Error('401 Unauthorized');
        if (!res.ok) throw new Error("Failed to download PDF");
        const blob = await res.blob(); const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = `report-${scanId}.pdf`;
        document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
      } catch (err) { handleAuthError(err); }
    };

    const handleLogout = () => { localStorage.removeItem('token'); navigate('/'); };

    return (
        <>
            <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/70 backdrop-blur-lg dark:border-gray-700 dark:bg-gray-800/70">
                <div className="container mx-auto flex h-16 items-center justify-between px-6">
                    <div className="flex items-center gap-3">
                        <DocumentMagnifyingGlassIcon className="h-7 w-7 text-blue-600" />
                        <span className="text-xl font-bold tracking-tight">Pentest Dashboard</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <IconButton onClick={toggleTheme} ariaLabel="Toggle theme">{theme === 'light' ? <MoonIcon className="h-6 w-6" /> : <SunIcon className="h-6 w-6" />}</IconButton>
                        <IconButton onClick={handleLogout} ariaLabel="Logout"><ArrowLeftOnRectangleIcon className="h-6 w-6" /></IconButton>
                    </div>
                </div>
            </header>
            <main className="container mx-auto p-6">
                 {error && <div className="mb-4"><Alert message={error} /></div>}
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:items-start">
                    <Card className="lg:sticky lg:top-24">
                        <h2 className="text-xl font-bold tracking-tight">New Scan</h2>
                        <form onSubmit={handleNewScan} className="mt-6 space-y-4">
                            <Input name="target" placeholder="Target IP / Domain" required />
                            <Select name="scanType" value={selectedScanType} onChange={(e) => setSelectedScanType(e.target.value)} required>
                                <option value="">Select Scan Type</option>
                                <option value="nmap">Nmap Scan</option>
                                <option value="openvas">OpenVAS Scan</option>
                            </Select>
                            {selectedScanType && scanOptions[selectedScanType] && (
                                <Select name="subOption" value={selectedSubOption} onChange={(e) => setSelectedSubOption(e.target.value)} required>
                                    <option value="">Select {scanOptions[selectedScanType].label} Option</option>
                                    {scanOptions[selectedScanType].subOptions.map(option => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                    ))}
                                </Select>
                            )}
                            <div className="space-y-3 pt-2">
                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="scheduled" checked={isScheduled} onChange={() => setIsScheduled(!isScheduled)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                                    <label htmlFor="scheduled" className="flex items-center gap-2 text-sm font-medium">
                                        <ClockIcon className="h-4 w-4" />
                                        Schedule Scan
                                    </label>
                                </div>
                                {isScheduled && (
                                    <div className="space-y-3 pl-6 border-l-2 border-gray-200 dark:border-gray-600">
                                        <Select value={scheduleType} onChange={(e) => setScheduleType(e.target.value)}>
                                            <option value="fixed">Fixed Schedule</option>
                                            <option value="custom">Custom Interval</option>
                                        </Select>
                                        {scheduleType === 'fixed' ? (
                                            <Select value={scheduleInterval} onChange={(e) => setScheduleInterval(e.target.value)}>
                                                {scheduleOptions.fixed.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                                            </Select>
                                        ) : (
                                            <div className="space-y-2">
                                                <div className="grid grid-cols-3 gap-2">
                                                    <div>
                                                        <label className="text-xs text-gray-500">Days</label>
                                                        <Input type="number" min="0" value={customInterval.days} onChange={(e) => setCustomInterval(p => ({...p, days: parseInt(e.target.value) || 0}))} />
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-gray-500">Hours</label>
                                                        <Input type="number" min="0" max="23" value={customInterval.hours} onChange={(e) => setCustomInterval(p => ({...p, hours: parseInt(e.target.value) || 0}))} />
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-gray-500">Minutes</label>
                                                        <Input type="number" min="0" max="59" value={customInterval.minutes} onChange={(e) => setCustomInterval(p => ({...p, minutes: parseInt(e.target.value) || 0}))} />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <Button type="submit" isLoading={isSubmitting} className="w-full">
                                {isScheduled ? 'Schedule Scan' : 'Start Scan'}
                            </Button>
                        </form>
                        <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
                            <ScheduledScans ref={scheduledScansRef} token={token} onRefresh={fetchScans} />
                        </div>
                    </Card>
                    <div className="lg:col-span-2">
                        <Card>
                            <div 
                                className="flex items-center justify-between cursor-pointer"
                                onClick={() => setIsHistoryOpen(!isHistoryOpen)}
                            >
                                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                                    <ChevronDownIcon 
                                        className={`h-5 w-5 text-gray-500 transform transition-transform duration-300 ${
                                            isHistoryOpen ? "rotate-0" : "-rotate-90"
                                        }`} 
                                    />
                                    Scan History
                                </h2>
                            </div>
                            <div
                                className={`transition-all duration-500 overflow-hidden ${
                                    isHistoryOpen ? "max-h-[1000px] opacity-100 mt-2" : "max-h-0 opacity-0"
                                }`}
                            >
                                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Select a scan to view its report. The list will auto-refresh for pending scans.</p>
                                <div className="mt-6">
                                    {isLoadingList && scans.length === 0 ? (
                                        <div className="flex justify-center py-8"><Spinner /></div>
                                    ) : (
                                        // --- FIX: PASS THE NEW DELETE HANDLER TO THE COMPONENT ---
                                        <ScanHistory 
                                            scans={scans} 
                                            selectedScanId={selectedScanId} 
                                            onSelectScan={setSelectedScanId} 
                                            onDownloadPdf={handleDownloadPdf}
                                            onDeleteScan={handleDeleteScan} 
                                        />
                                    )}
                                </div>
                            </div>
                            
                            <div ref={reportRef}>
                                {isLoadingContent ? (
                                    <div className="flex justify-center py-8 mt-6 border-t dark:border-gray-700"><Spinner /></div>
                                ) : (
                                    <MarkdownViewer markdownContent={markdownContent} onClear={() => setSelectedScanId(null)} onDownloadPdf={() => selectedScanId && handleDownloadPdf(selectedScanId)} />
                                )}
                            </div>
                        </Card>
                    </div>
                </div>
            </main>
        </>
    );
}
