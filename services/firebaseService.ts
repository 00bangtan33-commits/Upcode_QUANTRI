import { ImageRecord, User } from '../types';

const BASE_URL = "https://quan-ly-nhan-su-77160-default-rtdb.asia-southeast1.firebasedatabase.app";

// Helper to handle fetch errors
const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Firebase Error: ${response.status} ${response.statusText} - ${errorText}`);
  }
  return response.json();
};

// --- IMAGES ---

export const saveImage = async (record: ImageRecord): Promise<string> => {
  try {
    const response = await fetch(`${BASE_URL}/images.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(record),
    });
    const data = await handleResponse(response);
    return data.name; // Firebase returns { "name": "-Id..." }
  } catch (error) {
    console.error("Failed to save image:", error);
    throw error;
  }
};

export const fetchImages = async (): Promise<ImageRecord[]> => {
  try {
    const response = await fetch(`${BASE_URL}/images.json`);
    const data = await handleResponse(response);
    
    if (!data) return [];

    // Convert Firebase object { id: { ... }, id2: { ... } } to array
    return Object.keys(data).map(key => ({
      ...data[key],
      id: key
    })).sort((a, b) => b.timestamp - a.timestamp); // Sort by newest
  } catch (error) {
    console.error("Failed to fetch images:", error);
    return [];
  }
};

export const deleteImage = async (id: string): Promise<void> => {
   try {
    await fetch(`${BASE_URL}/images/${id}.json`, {
      method: 'DELETE',
    });
  } catch (error) {
    console.error("Failed to delete image:", error);
    throw error;
  }
}

export const updateImage = async (id: string, updates: Partial<ImageRecord>): Promise<void> => {
  try {
    await fetch(`${BASE_URL}/images/${id}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
  } catch (error) {
    console.error("Failed to update image:", error);
    throw error;
  }
};

// --- USERS ---

export const fetchUsers = async (): Promise<User[]> => {
    try {
        const response = await fetch(`${BASE_URL}/users.json`);
        const data = await handleResponse(response);
        if (!data) return [];
        return Object.keys(data).map(key => ({ ...data[key], id: key }));
    } catch (error) {
        console.error("Failed to fetch users", error);
        return [];
    }
};

export const saveUser = async (user: User): Promise<string> => {
    try {
        // If user has id, update existing user
        if (user.id) {
            const response = await fetch(`${BASE_URL}/users/${user.id}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(user)
            });
            await handleResponse(response);
            return user.id;
        } else {
            // Create new user
            const response = await fetch(`${BASE_URL}/users.json`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(user)
            });
            const data = await handleResponse(response);
            return data.name;
        }
    } catch (error) {
        console.error("Failed to save user", error);
        throw error;
    }
};

export const updateUser = async (id: string, updates: Partial<User>): Promise<void> => {
    try {
        // First get current user data
        const response = await fetch(`${BASE_URL}/users/${id}.json`);
        const currentUser = await handleResponse(response);
        
        // Merge updates with current data
        const updatedUser = { ...currentUser, ...updates, id };
        
        // Save updated user
        await fetch(`${BASE_URL}/users/${id}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedUser)
        });
    } catch (error) {
        console.error("Failed to update user", error);
        throw error;
    }
};

export const deleteUser = async (id: string): Promise<void> => {
    try {
        await fetch(`${BASE_URL}/users/${id}.json`, { method: 'DELETE' });
    } catch (error) {
        console.error("Failed to delete user", error);
        throw error;
    }
};