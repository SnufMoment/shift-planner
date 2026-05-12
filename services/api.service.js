export class ApiService {

    constructor(baseUrl, options = {}) {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
        this.resource = options.resource || 'shifts';
        this.delay = options.delay ?? 200;
        this.useFallback = options.useFallback ?? true;
        this.storageKey = 'shift_planner_data';

        this.headers = { 'Content-Type': 'application/json' };
        if (options.apiKey) {
            this.headers['Authorization'] = `Bearer ${options.apiKey}`;
        }

        this._initFallbackIfEmpty();
    }

    _initFallbackIfEmpty() {
        if (!this.useFallback) return;
        if (localStorage.getItem(this.storageKey)) return;

        const demoData = this._generateDemoData();
        localStorage.setItem(this.storageKey, JSON.stringify(demoData));
    }

    _generateDemoData() {
        const employees = ['Иванов А.П.', 'Петрова М.С.', 'Сидоров К.В.', 'Козлова Е.Д.', 'Смирнов П.И.'];
        const shifts = [];
        const today = new Date();

        for (let i = 0; i < 12; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() - 5 + i);
            const dateStr = d.toLocaleDateString('sv-SE');

            shifts.push({
                id: crypto.randomUUID(),
                employee: employees[i % employees.length],
                date: dateStr,
                start: i % 3 === 0 ? '08:00' : i % 3 === 1 ? '14:00' : '20:00',
                end: i % 3 === 0 ? '16:00' : i % 3 === 1 ? '22:00' : '04:00',
                type: i % 2 === 0 ? 'day' : 'night',
                createdAt: new Date().toISOString()
            });
        }
        return shifts;
    }


    _wait() {
        return new Promise(resolve => setTimeout(resolve, this.delay));
    }

    async getShifts() {
        await this._wait();

        try {
            const res = await fetch(`${this.baseUrl}/${this.resource}`, {
                headers: this.headers,
                mode: 'cors'
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            let data = await res.json();

            if (Array.isArray(data)) return data;
            if (data?.data && Array.isArray(data.data)) return data.data;
            if (data?.items && Array.isArray(data.items)) return data.items;
            if (data?.records && Array.isArray(data.records)) return data.records;

            const possibleKeys = ['shifts', 'results', 'entries'];
            for (const key of possibleKeys) {
                if (Array.isArray(data[key])) return data[key];
            }

            console.warn('⚠️ Не удалось распарсить ответ API, возвращаем пустой массив');
            return [];

        } catch (error) {
            console.warn('❌ Ошибка запроса к внешнему API:', error.message);

            if (this.useFallback) {
                console.log('🔄 Используем локальное хранилище (fallback)');
                return JSON.parse(localStorage.getItem(this.storageKey) || '[]');
            }

            throw error;
        }
    }

    async createShift(shiftData) {
        await this._wait();

        const payload = this._toPayload(shiftData);

        try {
            const res = await fetch(`${this.baseUrl}/${this.resource}`, {
                method: 'POST',
                headers: this.headers,
                body: JSON.stringify(payload),
                mode: 'cors'
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            const result = await res.json();

            if (!result?.id && payload) {
                result.id = crypto.randomUUID();
            }
            if (this.useFallback) {
                await this._syncToLocalStorage();
            }

            return result;

        } catch (error) {
            console.warn('❌ Ошибка создания смены:', error.message);

            if (this.useFallback) {
                return this._createShiftFallback(payload);
            }

            throw error;
        }
    }

    async updateShift(id, updateData) {
        await this._wait();

        const payload = this._toPayload(updateData);

        try {
            const res = await fetch(`${this.baseUrl}/${this.resource}/${id}`, {
                method: 'PUT',
                headers: this.headers,
                body: JSON.stringify(payload),
                mode: 'cors'
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            const result = await res.json();

            if (this.useFallback) {
                await this._syncToLocalStorage();
            }

            return result;

        } catch (error) {
            console.warn('❌ Ошибка обновления смены:', error.message);

            if (this.useFallback) {
                return this._updateShiftFallback(id, payload);
            }

            throw error;
        }
    }

    async deleteShift(id) {
        await this._wait();

        try {
            const res = await fetch(`${this.baseUrl}/${this.resource}/${id}`, {
                method: 'DELETE',
                headers: this.headers,
                mode: 'cors'
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            if (this.useFallback) {
                await this._syncToLocalStorage();
            }

            return { success: true, id };

        } catch (error) {
            console.warn('❌ Ошибка удаления смены:', error.message);

            if (this.useFallback) {
                return this._deleteShiftFallback(id);
            }

            throw error;
        }
    }

    _toPayload(data) {
        return {
            employee: data.employee || '',
            date: data.date || '',
            start: data.start || '',
            end: data.end || '',
        };
    }

    async _syncToLocalStorage() {
        try {
            const remote = await this.getShifts();
            localStorage.setItem(this.storageKey, JSON.stringify(remote));
        } catch (e) {
            console.warn('⚠️ Не удалось синхронизировать с localStorage:', e.message);
        }
    }


    async _createShiftFallback(payload) {
        const shifts = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        const newShift = { ...payload, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
        shifts.push(newShift);
        localStorage.setItem(this.storageKey, JSON.stringify(shifts));
        return newShift;
    }

    async _updateShiftFallback(id, updateData) {
        const shifts = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        const idx = shifts.findIndex(s => s.id === id);
        if (idx === -1) throw new Error('Смена не найдена');
        shifts[idx] = { ...shifts[idx], ...updateData, updatedAt: new Date().toISOString() };
        localStorage.setItem(this.storageKey, JSON.stringify(shifts));
        return shifts[idx];
    }

    async _deleteShiftFallback(id) {
        const shifts = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        const filtered = shifts.filter(s => s.id !== id);
        localStorage.setItem(this.storageKey, JSON.stringify(filtered));
        return { success: true, id };
    }
}