import { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export async function login(username, password) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Login failed');
  }
  
  return res.json();
}

export async function register(userData) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData)
  });
  
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Registration failed');
  }
  
  return res.json();
}

export async function validateToken(token) {
  const res = await fetch(`${API_URL}/auth/validate`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  return res.json();
}

export function getStoredToken() {
  return localStorage.getItem('examseat_token');
}

export function setStoredToken(token) {
  localStorage.setItem('examseat_token', token);
}

export function removeStoredToken() {
  localStorage.removeItem('examseat_token');
}

export function getStoredUser() {
  const user = localStorage.getItem('examseat_user');
  return user ? JSON.parse(user) : null;
}

export function setStoredUser(user) {
  localStorage.setItem('examseat_user', JSON.stringify(user));
}

export function removeStoredUser() {
  localStorage.removeItem('examseat_user');
}