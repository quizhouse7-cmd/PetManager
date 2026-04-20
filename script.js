document.addEventListener('DOMContentLoaded', async () => {
    // Theme setup
    const themeToggleBtn = document.getElementById('theme-toggle');
    const currentTheme = localStorage.getItem('theme') || 'light';
    if (currentTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeToggleBtn.innerHTML = '<i class="fas fa-sun"></i>';
    }

    themeToggleBtn.addEventListener('click', () => {
        let theme = document.documentElement.getAttribute('data-theme');
        if (theme === 'dark') {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('theme', 'light');
            themeToggleBtn.innerHTML = '<i class="fas fa-moon"></i>';
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
            themeToggleBtn.innerHTML = '<i class="fas fa-sun"></i>';
        }
    });

    const petForm = document.getElementById('add-pet-form');
    const petGrid = document.getElementById('pet-grid');
    const submitBtn = document.getElementById('submit-btn');

    let pets = [];
    let editMode = false;
    let editingPetId = null;

    // Medical Modal Elements
    const medicalModal = document.getElementById('medical-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const modalPetName = document.getElementById('modal-pet-name');
    const vaccineNameInput = document.getElementById('vaccine-name');
    const vaccineDateInput = document.getElementById('vaccine-date');
    const addVaccineBtn = document.getElementById('add-vaccine-btn');
    const vaccineListElem = document.getElementById('vaccine-list');
    const healthNotesInput = document.getElementById('health-notes');
    const saveNotesBtn = document.getElementById('save-notes-btn');
    
    const galleryUpload = document.getElementById('gallery-upload');
    const galleryGrid = document.getElementById('gallery-grid');
    const lightboxOverlay = document.getElementById('lightbox-overlay');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeLightboxBtn = document.getElementById('close-lightbox');

    let currentMedicalPetId = null;

    // Set max date for birthday input to today
    const todayStr = new Date().toISOString().split('T')[0];
    document.getElementById('pet-birthday').max = todayStr;

    // IndexedDB Setup
    const dbName = 'PetManagerDB';
    let db;

    const initDB = () => {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);

            request.onupgradeneeded = (e) => {
                const database = e.target.result;
                if (!database.objectStoreNames.contains('pets')) {
                    database.createObjectStore('pets', { keyPath: 'id' });
                }
            };

            request.onsuccess = (e) => {
                db = e.target.result;
                resolve(db);
            };

            request.onerror = (e) => reject(e.target.error);
        });
    };

    const loadPets = () => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['pets'], 'readonly');
            const store = transaction.objectStore('pets');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    };

    const savePetDB = (pet) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['pets'], 'readwrite');
            const store = transaction.objectStore('pets');
            const request = store.put(pet);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    };

    const removePetDB = (id) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['pets'], 'readwrite');
            const store = transaction.objectStore('pets');
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    };

    // Migrate from localStorage if needed
    const migrateData = async () => {
        const localPets = JSON.parse(localStorage.getItem('pets'));
        if (localPets && localPets.length > 0) {
            for (const pet of localPets) {
                await savePetDB(pet);
            }
            localStorage.removeItem('pets');
        }
    };

    // Helper function to get icon icon based on species
    const getSpeciesIcon = (species) => {
        const icons = {
            'Dog': 'fa-dog',
            'Cat': 'fa-cat',
            'Bird': 'fa-crow',
            'Fish': 'fa-fish',
            'Reptile': 'fa-dragon',
            'Small Pet': 'fa-kiwi-bird',
            'Other': 'fa-paw'
        };
        return icons[species] || 'fa-paw';
    };

    // Calculate age
    const calculateAge = (birthday) => {
        const birthDate = new Date(birthday);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    const readFile = (file) => {
        return new Promise((resolve, reject) => {
            if (!file) {
                resolve(null);
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e.target.error);
            reader.readAsDataURL(file);
        });
    };

    // Render pets
    const renderPets = () => {
        petGrid.innerHTML = '';

        if (pets.length === 0) {
            petGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-box-open"></i>
                    <p>No pets added yet. Add your first furry (or scaly) friend!</p>
                </div>
            `;
            return;
        }

        const sortedPets = [...pets].reverse();

        sortedPets.forEach((pet, index) => {
            const petCard = document.createElement('div');
            petCard.classList.add('pet-card');
            petCard.style.animationDelay = `${index * 0.05}s`;

            const age = calculateAge(pet.birthday);
            let ageDisplay = '';
            if (age === 0) {
                ageDisplay = '< 1 yr';
            } else {
                ageDisplay = `${age} yr${age !== 1 ? 's' : ''}`;
            }

            const mediaHTML = pet.photo
                ? `<img src="${pet.photo}" alt="${pet.name}" class="pet-photo">`
                : `<div class="pet-icon"><i class="fas ${getSpeciesIcon(pet.species)}"></i></div>`;

            const status = calculateHealthStatus(pet.id);

            petCard.innerHTML = `
                <div class="card-actions">
                    <button class="action-btn edit-btn" onclick="editPet('${pet.id}')" aria-label="Edit ${pet.name}" title="Edit pet">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete-btn" onclick="deletePet('${pet.id}')" aria-label="Delete ${pet.name}" title="Remove pet">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                ${mediaHTML}
                <h3 class="pet-name-with-badge">
                    ${pet.name}
                    <span class="status-badge ${status.colorClass}" title="${status.text}">
                        <i class="fas ${status.icon}"></i>
                    </span>
                </h3>
                <div class="pet-info">
                    <span><strong>Species:</strong></span>
                    <span>${pet.species}</span>
                </div>
                <div class="pet-info">
                    <span><strong>Birthday:</strong></span>
                    <span>${new Date(pet.birthday).toLocaleDateString()}</span>
                </div>
                 <div class="pet-info">
                    <span><strong>Age:</strong></span>
                    <span>${ageDisplay}</span>
                </div>
                <button class="view-records-btn" onclick="openMedicalModal('${pet.id}')">
                    <i class="fas fa-notes-medical"></i> View Records
                </button>
            `;
            petGrid.appendChild(petCard);
        });

        if (typeof renderHealthSummary === 'function') {
            renderHealthSummary();
        }
    };

    // Add pet
    petForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('pet-name').value.trim();
        const species = document.getElementById('pet-species').value;
        const birthday = document.getElementById('pet-birthday').value;
        const fileInput = document.getElementById('pet-photo');
        const file = fileInput.files[0];

        if (!name || !species || !birthday) return;

        let photoData = null;
        if (file) {
            photoData = await readFile(file);
        }

        if (editMode && editingPetId !== null) {
            const index = pets.findIndex(p => p.id === editingPetId);
            if (index !== -1) {
                if (!photoData && pets[index].photo) {
                    photoData = pets[index].photo;
                }

                pets[index] = {
                    ...pets[index],
                    name,
                    species,
                    birthday,
                    photo: photoData
                };
                await savePetDB(pets[index]);
            }
            editMode = false;
            editingPetId = null;
            submitBtn.textContent = 'Add Pet';
        } else {
            const newPet = {
                id: Date.now().toString(),
                name,
                species,
                birthday,
                photo: photoData
            };
            pets.push(newPet);
            await savePetDB(newPet);
        }

        renderPets();
        petForm.reset();
    });

    // Edit pet
    window.editPet = (id) => {
        const pet = pets.find(p => p.id === id);
        if (!pet) return;

        document.getElementById('pet-name').value = pet.name;
        document.getElementById('pet-species').value = pet.species;
        document.getElementById('pet-birthday').value = pet.birthday;
        // File input cannot be programmatically set for security reasons, so it stays empty.
        // User only needs to upload a new one if they want to change the photo.

        editMode = true;
        editingPetId = id;
        submitBtn.textContent = 'Save Changes';

        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.getElementById('pet-name').focus();
    };

    // Delete pet
    window.deletePet = async (id) => {
        const pet = pets.find(p => p.id === id);
        if (!pet) return;

        if (confirm(`Are you sure you want to remove ${pet.name}?`)) {
            pets = pets.filter(p => p.id !== id);
            await removePetDB(id);

            if (editMode && editingPetId === id) {
                editMode = false;
                editingPetId = null;
                submitBtn.textContent = 'Add Pet';
                petForm.reset();
            }

            renderPets();
        }
    };

    // --- Medical & Vaccination Logic ---
    const getHealthData = (id) => {
        const data = localStorage.getItem('health_' + id);
        return data ? JSON.parse(data) : { vaccines: [], notes: '' };
    };

    const saveHealthData = (id, data) => {
        localStorage.setItem('health_' + id, JSON.stringify(data));
    };

    const calculateHealthStatus = (id) => {
        const healthData = getHealthData(id);
        if (!healthData || !healthData.vaccines || healthData.vaccines.length === 0) {
            return { type: 'overdue', icon: 'fa-exclamation-circle', text: 'Overdue', colorClass: 'status-overdue' };
        }
        
        const latestDateStr = healthData.vaccines.reduce((latest, current) => {
            return (new Date(current.date) > new Date(latest)) ? current.date : latest;
        }, healthData.vaccines[0].date);

        const latestDate = new Date(latestDateStr);
        const today = new Date();
        
        const diffTime = today.getTime() - latestDate.getTime();
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        const diffMonths = diffDays / 30.436875;

        if (diffMonths > 12) return { type: 'overdue', icon: 'fa-exclamation-circle', text: 'Overdue', colorClass: 'status-overdue' };
        if (diffMonths >= 11) return { type: 'due-soon', icon: 'fa-exclamation-triangle', text: 'Due Soon', colorClass: 'status-due-soon' };
        return { type: 'up-to-date', icon: 'fa-shield-alt', text: 'Up to Date', colorClass: 'status-up-to-date' };
    };

    const renderPetPulseStatus = () => {
        const statTotal = document.getElementById('stat-total');
        const statUptodate = document.getElementById('stat-uptodate');
        const statAttention = document.getElementById('stat-attention');
        
        if (!statTotal) return;

        let upToDateCount = 0;
        let attentionCount = 0;

        pets.forEach(pet => {
            const statusType = calculateHealthStatus(pet.id).type;
            if (statusType === 'up-to-date') {
                upToDateCount++;
            } else {
                attentionCount++;
            }
        });

        statTotal.textContent = pets.length;
        statUptodate.textContent = upToDateCount;
        statAttention.textContent = attentionCount;
    };

    const renderHealthSummary = () => {
        renderPetPulseStatus();
        
        const summaryBar = document.getElementById('health-summary-bar');
        const summaryText = document.getElementById('health-summary-text');
        
        if (!summaryBar || !summaryText) return;

        if (pets.length === 0) {
            summaryBar.style.display = 'none';
            return;
        }

        const alerts = pets.map(pet => {
            return { name: pet.name, status: calculateHealthStatus(pet.id).type };
        }).filter(p => p.status === 'overdue' || p.status === 'due-soon');

        if (alerts.length === 0) {
            summaryBar.style.display = 'none';
            return;
        }

        const hasOverdue = alerts.some(p => p.status === 'overdue');
        summaryBar.className = hasOverdue ? 'health-summary-bar' : 'health-summary-bar warning';
        
        const names = alerts.map(p => p.name);
        let nameStr = '';
        if (names.length === 1) {
            nameStr = names[0];
        } else if (names.length === 2) {
            nameStr = `${names[0]} and ${names[1]}`;
        } else {
            nameStr = `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
        }

        summaryText.innerHTML = `${nameStr} need${names.length > 1 ? '' : 's'} medical attention!`;
        summaryBar.style.display = 'flex';
    };

    const renderVaccineList = (vaccines) => {
        vaccineListElem.innerHTML = '';
        if (vaccines.length === 0) {
            vaccineListElem.innerHTML = '<li style="color: #8c8480;">No vaccines recorded yet.</li>';
            return;
        }
        vaccines.forEach((vac, index) => {
            const li = document.createElement('li');
            li.className = 'vaccine-item';
            li.innerHTML = `
                <div>
                    <span class="vaccine-item-name">${vac.name}</span>
                    <span class="vaccine-item-date"> - ${new Date(vac.date).toLocaleDateString()}</span>
                </div>
                <button class="delete-vaccine-btn" onclick="deleteVaccine(${index})" title="Delete"><i class="fas fa-trash"></i></button>
            `;
            vaccineListElem.appendChild(li);
        });
    };

    const renderGallery = (pet) => {
        if (!galleryGrid) return;
        galleryGrid.innerHTML = '';
        const gallery = pet.gallery || [];
        if (gallery.length === 0) {
            galleryGrid.innerHTML = '<p style="color: var(--text-muted); font-size: 0.9rem; grid-column: 1 / -1;">No photos yet. Choose to upload above!</p>';
            return;
        }

        gallery.forEach(imgSrc => {
            const img = document.createElement('img');
            img.src = imgSrc;
            img.className = 'gallery-item';
            img.alt = 'Gallery Photo';
            img.addEventListener('click', () => {
                if (lightboxImg && lightboxOverlay) {
                    lightboxImg.src = imgSrc;
                    lightboxOverlay.classList.add('show');
                }
            });
            galleryGrid.appendChild(img);
        });
    };

    window.openMedicalModal = (id) => {
        currentMedicalPetId = id;
        const pet = pets.find(p => p.id === id);
        if (!pet) return;

        modalPetName.textContent = `${pet.name}'s Medical Records`;

        const healthData = getHealthData(id);
        healthNotesInput.value = healthData.notes || '';
        renderVaccineList(healthData.vaccines);
        renderGallery(pet);

        medicalModal.classList.add('show');
    };

    const closeMedicalModal = () => {
        medicalModal.classList.remove('show');
        currentMedicalPetId = null;
        vaccineNameInput.value = '';
        vaccineDateInput.value = '';
    };

    closeModalBtn.addEventListener('click', closeMedicalModal);

    window.addEventListener('click', (e) => {
        if (e.target === medicalModal) {
            closeMedicalModal();
        }
    });

    addVaccineBtn.addEventListener('click', () => {
        if (!currentMedicalPetId) return;
        const name = vaccineNameInput.value.trim();
        const date = vaccineDateInput.value;
        if (!name || !date) {
            alert('Please provide both vaccine name and date.');
            return;
        }

        const healthData = getHealthData(currentMedicalPetId);
        healthData.vaccines.push({ name, date });
        saveHealthData(currentMedicalPetId, healthData);

        renderVaccineList(healthData.vaccines);
        vaccineNameInput.value = '';
        vaccineDateInput.value = '';
        renderPets();
    });

    window.deleteVaccine = (index) => {
        if (!currentMedicalPetId) return;
        if (confirm('Delete this vaccine record?')) {
            const healthData = getHealthData(currentMedicalPetId);
            healthData.vaccines.splice(index, 1);
            saveHealthData(currentMedicalPetId, healthData);
            renderVaccineList(healthData.vaccines);
            renderPets();
        }
    };

    saveNotesBtn.addEventListener('click', () => {
        if (!currentMedicalPetId) return;
        const healthData = getHealthData(currentMedicalPetId);
        healthData.notes = healthNotesInput.value;
        saveHealthData(currentMedicalPetId, healthData);

        // Show brief visual feedback
        const originalText = saveNotesBtn.textContent;
        saveNotesBtn.textContent = 'Saved!';
        saveNotesBtn.style.backgroundColor = 'var(--secondary-color)';
        setTimeout(() => {
            saveNotesBtn.textContent = originalText;
            saveNotesBtn.style.backgroundColor = '';
        }, 2000);
    });

    if (galleryUpload) {
        galleryUpload.addEventListener('change', async (e) => {
            if (!currentMedicalPetId) return;
            const index = pets.findIndex(p => p.id === currentMedicalPetId);
            if (index === -1) return;

            const files = Array.from(e.target.files);
            if (files.length === 0) return;

            pets[index].gallery = pets[index].gallery || [];

            for (const file of files) {
                const data = await readFile(file);
                pets[index].gallery.push(data);
            }

            await savePetDB(pets[index]);
            renderGallery(pets[index]);
            renderPets(); // Refresh overall state
            galleryUpload.value = ''; // Reset input
        });
    }

    if (closeLightboxBtn) {
        closeLightboxBtn.addEventListener('click', () => {
            lightboxOverlay.classList.remove('show');
        });
    }

    if (lightboxOverlay) {
        lightboxOverlay.addEventListener('click', (e) => {
            if (e.target === lightboxOverlay) {
                lightboxOverlay.classList.remove('show');
            }
        });
    }

    const printPassportBtn = document.getElementById('print-passport-btn');
    const printContainer = document.getElementById('print-container');

    printPassportBtn.addEventListener('click', () => {
        if (!currentMedicalPetId) return;
        const pet = pets.find(p => p.id === currentMedicalPetId);
        if (!pet) return;

        const healthData = getHealthData(currentMedicalPetId);
        
        const mediaHTML = pet.photo
            ? `<img src="${pet.photo}" alt="${pet.name}" class="passport-photo">`
            : `<div class="passport-icon"><i class="fas ${getSpeciesIcon(pet.species)}"></i></div>`;

        let vaccineRows = '';
        if (healthData.vaccines.length === 0) {
            vaccineRows = '<tr><td colspan="2">No vaccines recorded.</td></tr>';
        } else {
            healthData.vaccines.forEach(vac => {
                vaccineRows += `
                    <tr>
                        <td>${vac.name}</td>
                        <td>${new Date(vac.date).toLocaleDateString()}</td>
                    </tr>
                `;
            });
        }

        const age = calculateAge(pet.birthday);
        
        const printHTML = `
            <div class="passport-header">
                ${mediaHTML}
                <div class="passport-details">
                    <h1>${pet.name}</h1>
                    <p><strong>Species:</strong> ${pet.species}</p>
                    <p><strong>Birthday:</strong> ${new Date(pet.birthday).toLocaleDateString()} (${age} years old)</p>
                </div>
            </div>
            
            <div class="print-section">
                <h2>Vaccination Records</h2>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>Vaccine</th>
                            <th>Date Administered</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${vaccineRows}
                    </tbody>
                </table>
            </div>

            <div class="print-section">
                <h2>Health Notes</h2>
                <div class="print-notes">${healthData.notes || 'No notes available.'}</div>
            </div>
        `;

        printContainer.innerHTML = printHTML;

        // Briefly wait to ensure external assets (images) or DOM renders before print dialog
        setTimeout(() => {
            window.print();
        }, 150);
    });

    // --- Data Insurance (Backup & Restore) ---
    const exportDataBtn = document.getElementById('export-data-btn');
    const importDataFile = document.getElementById('import-data-file');

    exportDataBtn.addEventListener('click', async () => {
        try {
            // Get all pets from IndexedDB
            const allPets = await loadPets();

            // Get all health records from localStorage
            const healthRecords = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key.startsWith('health_')) {
                    healthRecords[key] = JSON.parse(localStorage.getItem(key));
                }
            }

            const backupData = {
                pets: allPets,
                health: healthRecords
            };

            const dataStr = JSON.stringify(backupData);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = url;
            link.download = 'pet_passport_backup.json';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            // Visual feedback
            const originalText = exportDataBtn.innerHTML;
            exportDataBtn.innerHTML = '<i class="fas fa-check"></i> Exported!';
            setTimeout(() => {
                exportDataBtn.innerHTML = originalText;
            }, 2000);
        } catch (error) {
            console.error('Error exporting data:', error);
            alert('Failed to export data.');
        }
    });

    importDataFile.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            const backupData = JSON.parse(text);

            if (!backupData.pets || !backupData.health) {
                throw new Error('Invalid backup file format.');
            }

            if (confirm('This will replace all your current data. Are you sure?')) {
                // Clear existing localStorage health data
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key.startsWith('health_')) {
                        keysToRemove.push(key);
                    }
                }
                keysToRemove.forEach(k => localStorage.removeItem(k));

                // Clear existing IndexedDB pets
                const transaction = db.transaction(['pets'], 'readwrite');
                const store = transaction.objectStore('pets');
                store.clear();

                // Wait for clear to finish
                await new Promise((resolve, reject) => {
                    transaction.oncomplete = () => resolve();
                    transaction.onerror = () => reject(transaction.error);
                });

                // Restore localStorage health data
                Object.keys(backupData.health).forEach(key => {
                    localStorage.setItem(key, JSON.stringify(backupData.health[key]));
                });

                // Restore IndexedDB pets
                for (const p of backupData.pets) {
                    await savePetDB(p);
                }

                // Refresh UI
                pets = await loadPets();
                renderPets();
                alert('Data successfully restored!');
            }
        } catch (error) {
            console.error('Error importing data:', error);
            alert('Failed to import data. Please ensure it is a valid backup file.');
        } finally {
            importDataFile.value = '';
        }
    });

    // Bootstrapping
    try {
        await initDB();
        await migrateData();
        pets = await loadPets();
        renderPets();
    } catch (error) {
        console.error("Failed to initialize database:", error);
    }
});
