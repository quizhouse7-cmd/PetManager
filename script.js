document.addEventListener('DOMContentLoaded', () => {
    const petForm = document.getElementById('add-pet-form');
    const petGrid = document.getElementById('pet-grid');
    const submitBtn = document.getElementById('submit-btn');

    // Load pets from local storage
    let pets = JSON.parse(localStorage.getItem('pets')) || [];

    // Edit state
    let editMode = false;
    let editingPetId = null;

    // Set max date for birthday input to today
    const todayStr = new Date().toISOString().split('T')[0];
    document.getElementById('pet-birthday').max = todayStr;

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

        // Sort pets: newest first might be nice, or leave as added. Let's do newest first.
        const sortedPets = [...pets].reverse();

        sortedPets.forEach((pet, index) => {
            // Find true index in original array
            const originalIndex = pets.findIndex(p => p.id === pet.id);

            const petCard = document.createElement('div');
            petCard.classList.add('pet-card');
            petCard.style.animationDelay = `${index * 0.05}s`;

            const age = calculateAge(pet.birthday);
            let ageDisplay = '';
            if (age === 0) {
                // Could be months old
                ageDisplay = '< 1 yr';
            } else {
                ageDisplay = `${age} yr${age !== 1 ? 's' : ''}`;
            }

            petCard.innerHTML = `
                <div class="card-actions">
                    <button class="action-btn edit-btn" onclick="editPet('${pet.id}')" aria-label="Edit ${pet.name}" title="Edit pet">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete-btn" onclick="deletePet('${pet.id}')" aria-label="Delete ${pet.name}" title="Remove pet">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="pet-icon">
                    <i class="fas ${getSpeciesIcon(pet.species)}"></i>
                </div>
                <h3>${pet.name}</h3>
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
            `;
            petGrid.appendChild(petCard);
        });
    };

    // Add pet
    petForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const name = document.getElementById('pet-name').value.trim();
        const species = document.getElementById('pet-species').value;
        const birthday = document.getElementById('pet-birthday').value;

        if (!name || !species || !birthday) return;

        if (editMode && editingPetId !== null) {
            const index = pets.findIndex(p => p.id === editingPetId);
            if (index !== -1) {
                pets[index] = {
                    ...pets[index],
                    name,
                    species,
                    birthday
                };
            }
            editMode = false;
            editingPetId = null;
            submitBtn.textContent = 'Add Pet';
        } else {
            const newPet = {
                id: Date.now().toString(),
                name,
                species,
                birthday
            };
            pets.push(newPet);
        }

        savePets();
        renderPets();
        petForm.reset();

        // Optional: show a mini success animation or toast
    });

    // Edit pet
    window.editPet = (id) => {
        const pet = pets.find(p => p.id === id);
        if (!pet) return;

        document.getElementById('pet-name').value = pet.name;
        document.getElementById('pet-species').value = pet.species;
        document.getElementById('pet-birthday').value = pet.birthday;

        editMode = true;
        editingPetId = id;
        submitBtn.textContent = 'Save Changes';

        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.getElementById('pet-name').focus();
    };

    // Delete pet
    window.deletePet = (id) => {
        const pet = pets.find(p => p.id === id);
        if (!pet) return;

        if (confirm(`Are you sure you want to remove ${pet.name}?`)) {
            pets = pets.filter(p => p.id !== id);
            savePets();

            if (editMode && editingPetId === id) {
                editMode = false;
                editingPetId = null;
                submitBtn.textContent = 'Add Pet';
                petForm.reset();
            }

            renderPets();
        }
    };

    // Save to local storage
    const savePets = () => {
        localStorage.setItem('pets', JSON.stringify(pets));
    };

    // Initial render
    renderPets();
});
