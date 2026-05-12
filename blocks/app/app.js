import { ApiService } from '../../services/api.service.js';
import { Calendar } from '../calendar/calendar.js';

class ShiftPlannerApp {
    constructor() {
        this.api = new ApiService(
            'https://69fcabdd30ad0a6fd1bffb01.mockapi.io/api/v1', { useFallback: true });
        this.gridEl = document.getElementById('calendarGrid');
        this.periodLabel = document.getElementById('currentPeriod');
        this.modalEl = document.getElementById('shiftModal');
        this.formEl = document.getElementById('shiftForm');
        this.ui = new Calendar(this.gridEl, this.periodLabel, this.modalEl);

        this.currentWeekStart = this._getMonday(new Date());
        this.filterValue = '';
        this._initTheme();
        this.init();
    }

    async init() {
        this._updatePeriodLabel();
        this.ui.renderWeek(this.currentWeekStart);
        await this.loadShifts();
        this._bindEvents();
    }

    _initTheme() {
        const saved = localStorage.getItem('theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const theme = saved || (prefersDark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
    }

    async loadShifts() {
        try {
            const all = await this.api.getShifts();
            const filtered = this.filterValue
                ? all.filter(s => s.employee.toLowerCase().includes(this.filterValue.toLowerCase()))
                : all;
            const weekStart = new Date(this.currentWeekStart);
            weekStart.setHours(0, 0, 0, 0);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 7);
            const weekShifts = filtered.filter(s => {
                const d = new Date(s.date + 'T00:00:00');
                return d >= weekStart && d < weekEnd;
            });
            this.ui.renderShifts(weekShifts);
        } catch (err) { console.error('❌ Ошибка загрузки:', err); }
    }

    _bindEvents() {
        document.getElementById('addShiftBtn').addEventListener('click', () => this.ui.openModal());
        document.getElementById('closeModal').addEventListener('click', () => this.modalEl.close());
        this.modalEl.addEventListener('click', (e) => { if (e.target === this.modalEl) this.modalEl.close(); });

        document.getElementById('themeToggle').addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('theme', next);
        });

        this.formEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(this.formEl));
            const id = data.id || null;
            delete data.id;
            const scheduleType = data.scheduleType || 'once';
            delete data.scheduleType;
            const weeks = parseInt(data.weeks) || 4;
            delete data.weeks;

            try {
                if (id) {
                    await this.api.updateShift(id, { employee: data.employee, date: data.date, start: data.start, end: data.end });
                } else if (scheduleType === 'once') {
                    await this.api.createShift(data);
                } else {
                    const shifts = this._generatePatternShifts(data, scheduleType, weeks);
                    for (const s of shifts) await this.api.createShift(s);
                }
                this.modalEl.close();
                await this.loadShifts();
            } catch (err) {
                console.error('❌ Ошибка сохранения:', err);
                alert('Не удалось сохранить. Проверьте консоль (F12).');
            }
        });

        this.gridEl.addEventListener('click', async (e) => {
            const card = e.target.closest('.shift-card');
            if (!card) return;
            if (e.target.closest('.shift-card__delete')) {
                if (confirm('Удалить смену?')) { await this.api.deleteShift(card.dataset.id); await this.loadShifts(); }
                return;
            }
            const shifts = await this.api.getShifts();
            const shift = shifts.find(s => s.id === card.dataset.id);
            if (shift) this.ui.openModal(shift);
        });

        document.getElementById('prevWeek').addEventListener('click', () => this._changeWeek(-1));
        document.getElementById('nextWeek').addEventListener('click', () => this._changeWeek(1));
        document.getElementById('employeeFilter').addEventListener('input', (e) => {
            this.filterValue = e.target.value.trim(); this.loadShifts();
        });
    }

    _generatePatternShifts(base, pattern, weeks) {
        const [work, rest] = pattern.split('/').map(Number);
        const start = new Date(base.date + 'T00:00:00');
        const end = new Date(start);
        end.setDate(end.getDate() + weeks * 7);
        const shifts = [];
        let current = new Date(start);
        let dayCounter = 0;
        let isWork = true;

        while (current <= end) {
            if (isWork) {
                shifts.push({
                    employee: base.employee,
                    date: current.toISOString().split('T')[0],
                    start: base.start,
                    end: base.end
                });
            }
            dayCounter++;
            if (isWork && dayCounter >= work) { isWork = false; dayCounter = 0; }
            else if (!isWork && dayCounter >= rest) { isWork = true; dayCounter = 0; }
            current.setDate(current.getDate() + 1);
        }
        return shifts;
    }

    _changeWeek(offset) {
        this.currentWeekStart.setDate(this.currentWeekStart.getDate() + offset * 7);
        this._updatePeriodLabel();
        this.ui.renderWeek(this.currentWeekStart);
        this.loadShifts();
    }

    _updatePeriodLabel() {
        const end = new Date(this.currentWeekStart);
        end.setDate(end.getDate() + 6);
        this.periodLabel.textContent = `${this.currentWeekStart.toLocaleDateString('ru-RU')} – ${end.toLocaleDateString('ru-RU')}`;
    }

    _getMonday(d) {
        const date = new Date(d);
        const day = date.getDay();
        const diff = date.getDate() - day + (day === 0 ? -6 : 1);
        date.setDate(diff);
        date.setHours(0, 0, 0, 0);
        return date;
    }
}

document.addEventListener('DOMContentLoaded', () => new ShiftPlannerApp());