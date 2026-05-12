export class Calendar {
    constructor(gridEl, periodLabel, modal) {
        this.grid = gridEl;
        this.periodLabel = periodLabel;
        this.modal = modal;
        this.form = modal.querySelector('form');
        this.daysOfWeek = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
        this.scheduleTypeSelect = this.form.querySelector('[name="scheduleType"]');
        this.weeksGroup = this.form.querySelector('.modal__weeks-group');
        this._bindScheduleToggle();
    }

    _bindScheduleToggle() {
        this.scheduleTypeSelect.addEventListener('change', () => {
            const isPattern = this.scheduleTypeSelect.value !== 'once';
            this.weeksGroup.classList.toggle('modal__group--hidden', !isPattern);
        });
    }

    renderWeek(startDate) {
        this.grid.innerHTML = '';
        const now = new Date();
        const todayStr = now.toLocaleDateString('sv-SE');

        this.daysOfWeek.forEach((day, i) => {
            const d = new Date(startDate);
            d.setDate(startDate.getDate() + i);
            const dateStr = d.toLocaleDateString('sv-SE');

            const cell = document.createElement('div');
            cell.className = 'calendar__day';
            cell.dataset.date = dateStr;

            if (dateStr === todayStr) cell.classList.add('calendar__day--today');
            if (i >= 5) cell.classList.add('calendar__day--weekend');

            const header = document.createElement('div');
            header.className = 'calendar__day--header';
            header.textContent = `${day}, ${d.toLocaleDateString('ru-RU', { day:'2-digit', month:'2-digit' })}`;
            cell.appendChild(header);
            this.grid.appendChild(cell);
        });
    }

    renderShifts(shifts) {
        this.grid.querySelectorAll('.shift-card').forEach(el => el.remove());
        shifts.forEach(shift => {
            const cell = this.grid.querySelector(`.calendar__day[data-date="${shift.date}"]`);
            if (!cell) return;
            const card = document.createElement('div');
            card.className = 'shift-card';
            card.innerHTML = `
        <div class="shift-card__time">${shift.start}–${shift.end}</div>
        <div class="shift-card__employee">${shift.employee}</div>
        <button class="shift-card__delete" title="Удалить" type="button">×</button>
      `;
            card.dataset.id = shift.id;
            cell.appendChild(card);
        });
    }

    openModal(shift = null) {
        this.form.reset();
        this.form.querySelector('[name="id"]').value = shift ? shift.id : '';
        this.form.querySelector('[name="employee"]').value = shift ? shift.employee : '';
        this.form.querySelector('[name="date"]').value = shift ? shift.date : '';
        this.form.querySelector('[name="start"]').value = shift ? shift.start : '';
        this.form.querySelector('[name="end"]').value = shift ? shift.end : '';
        this.form.querySelector('[name="scheduleType"]').value = 'once';
        this.form.querySelector('[name="weeks"]').value = 4;
        this.form.querySelector('.modal__title').textContent = shift ? 'Редактировать смену' : 'Новая смена';
        this.weeksGroup.classList.add('modal__group--hidden');
        this.modal.showModal();
    }

    closeModal() { this.modal.close(); }
}
