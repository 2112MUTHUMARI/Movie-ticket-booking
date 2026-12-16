import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download, Printer, QrCode, Ticket } from 'lucide-react';
import type { Booking } from '../types';
import { formatDateTime, formatInr } from '../utils/format';

interface BookingConfirmationPageProps {
  booking: Booking;
  onViewMyBookings: () => void;
  onBrowseMovies: () => void;
}

export const BookingConfirmationPage: React.FC<BookingConfirmationPageProps> = ({
  booking,
  onViewMyBookings,
  onBrowseMovies,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const showTimeFormatted = formatDateTime(booking.showDateTime);

  useEffect(() => {
    const qrPayload = JSON.stringify({
      app: 'Movie Ticket Booking',
      bookingId: booking.bookingReference,
      movie: booking.movieTitle,
      cinema: booking.cinemaName,
      screen: booking.screen,
      showTime: showTimeFormatted,
      seats: booking.seatLabels.join(', '),
      status: booking.status,
    });

    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 2,
      color: {
        dark: '#070B14',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [booking, showTimeFormatted]);

  async function handleDownloadTicket(): Promise<void> {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 520;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Card container
      ctx.fillStyle = '#0C1322';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(28, 28, 844, 464, 20);
      ctx.fill();
      ctx.stroke();

      // Top red accent bar
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(28, 28, 844, 10);

      // Header text
      ctx.fillStyle = '#F87171';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('MOVIE TICKET BOOKING · DIGITAL E-TICKET', 56, 76);

      ctx.fillStyle = booking.status === 'CONFIRMED' ? '#34D399' : '#F87171';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(booking.status, 740, 76);

      // Movie Title
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(booking.movieTitle, 56, 132);

      // Cinema & Showtime
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '18px sans-serif';
      ctx.fillText(`${booking.cinemaName} · ${booking.cinemaLocation}`, 56, 170);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '16px sans-serif';
      ctx.fillText(`${booking.screen}`, 56, 200);

      ctx.fillStyle = '#F87171';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(showTimeFormatted, 56, 236);

      // Divider
      ctx.strokeStyle = '#334155';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(56, 270);
      ctx.lineTo(580, 270);
      ctx.stroke();
      ctx.setLineDash([]);

      // Seats & Amount
      ctx.fillStyle = '#94A3B8';
      ctx.font = '14px sans-serif';
      ctx.fillText(`SEATS (${booking.ticketCount})`, 56, 308);
      ctx.fillText('TOTAL AMOUNT', 320, 308);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(booking.seatLabels.join(', '), 56, 342);
      ctx.fillText(formatInr(booking.totalAmount), 320, 342);

      // Booking ID & Customer
      ctx.fillStyle = '#94A3B8';
      ctx.font = '14px sans-serif';
      ctx.fillText('UNIQUE BOOKING ID', 56, 396);
      ctx.fillText('PASSENGER', 320, 396);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(booking.bookingReference, 56, 428);
      ctx.font = '18px sans-serif';
      ctx.fillText(booking.userName, 320, 428);

      // QR Code on right
      if (qrDataUrl) {
        const img = new Image();
        img.src = qrDataUrl;
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(626, 125, 208, 208, 12);
        ctx.fill();
        ctx.drawImage(img, 636, 135, 188, 188);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '12px monospace';
        ctx.fillText('SCAN AT ENTRANCE', 662, 360);
      }

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${booking.bookingReference}-ticket.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-2 print:hidden">
        <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          {booking.status === 'CONFIRMED' ? 'Digital Movie Ticket' : 'Cancelled Ticket Record'}
        </h1>
        <p className="text-sm text-slate-400">
          {booking.status === 'CONFIRMED'
            ? 'Your seats are locked and ready. Scan the QR code at the cinema entrance.'
            : 'This booking has been cancelled and the seats have been released.'}
        </p>
      </div>

      {/* E-Ticket Card */}
      <div className="bg-[#0C1322] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl shadow-black/40">
        <div className="h-1.5 bg-red-600 w-full" />

        <div className="px-6 py-5 bg-[#070B14] border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-red-400 font-semibold block">
              Movie Ticket Booking · E-Ticket
            </span>
            <span className="font-mono text-xl font-bold text-white tracking-wider mt-0.5 block">
              {booking.bookingReference}
            </span>
          </div>
          <span
            className={`text-xs font-semibold ${
              booking.status === 'CONFIRMED' ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {booking.status}
          </span>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-6">
            <div className="flex items-start gap-5 pb-6 border-b border-dashed border-slate-700">
              <img
                src={booking.posterUrl}
                alt={`${booking.movieTitle} poster`}
                referrerPolicy="no-referrer"
                className="w-20 h-28 object-cover rounded-lg border border-slate-800 shrink-0"
              />
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-white">{booking.movieTitle}</h2>
                <p className="text-sm text-slate-300">
                  {booking.cinemaName} · {booking.cinemaLocation}
                </p>
                <p className="text-xs text-slate-400">{booking.screen}</p>
                <p className="text-sm font-semibold text-red-400 tabular-nums pt-1">
                  {showTimeFormatted}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Seats ({booking.ticketCount})</span>
                <span className="font-mono text-lg font-bold text-white">
                  {booking.seatLabels.join(', ')}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-400 block">Total Paid</span>
                <span className="font-mono text-lg font-bold text-white tabular-nums">
                  {formatInr(booking.totalAmount)}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-400 block">Booked By</span>
                <span className="text-white font-medium truncate block">{booking.userName}</span>
              </div>
            </div>
          </div>

          {/* Scannable QR Code Panel */}
          <div className="md:col-span-4 flex flex-col items-center justify-center p-4 bg-[#070B14] border border-slate-800 rounded-xl space-y-2.5">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${booking.bookingReference}`}
                className="w-40 h-40 rounded-lg bg-white p-1.5"
              />
            ) : (
              <div className="w-40 h-40 rounded-lg bg-slate-900 flex items-center justify-center text-slate-500">
                <QrCode className="w-12 h-12" />
              </div>
            )}
            <span className="font-mono text-[11px] text-slate-400 tracking-wider uppercase">
              Scan at Cinema Entry
            </span>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#070B14] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadTicket()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Preparing...' : 'Download Ticket'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Ticket</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onViewMyBookings}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              <span>Book More Movies</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
