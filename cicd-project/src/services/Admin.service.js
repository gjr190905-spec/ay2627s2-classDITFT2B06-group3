const createError = require('http-errors');
const Admin = require('../models/Admin.model');

function getMetrics() {
  return Admin.getMetrics();
}

async function assignStall(accountId, stallId) {
  const stall = await Admin.assignStall(accountId, stallId);
  if (!stall) {
    throw createError(409, 'Choose an existing vendor account and a stall without another owner.');
  }
  return stall;
}

function validateStallDetails(input) {
  const { stallName, foodCourtId, pickupLocation, description, isOpen, capacityPerSlot } = input;
  if (typeof stallName !== 'string' || !stallName.trim()) {
    throw createError(400, 'Stall name is required.');
  }
  if (!Number.isInteger(foodCourtId) || foodCourtId < 1 || foodCourtId > 2147483647) {
    throw createError(400, 'Choose a food court.');
  }
  if (typeof pickupLocation !== 'string' || !pickupLocation.trim()) {
    throw createError(400, 'Pickup location is required.');
  }
  if (description != null && typeof description !== 'string') {
    throw createError(400, 'Description must be text.');
  }
  if (isOpen !== undefined && typeof isOpen !== 'boolean') {
    throw createError(400, 'Choose Open or Closed.');
  }
  if (capacityPerSlot !== undefined && (
    !Number.isInteger(capacityPerSlot) || capacityPerSlot < 1 || capacityPerSlot > 2147483647
  )) {
    throw createError(400, 'Default orders per slot must be a positive whole number.');
  }
  return {
    stallName: stallName.trim(),
    foodCourtId,
    pickupLocation: pickupLocation.trim(),
    description: description?.trim() || null,
    isOpen,
    capacityPerSlot,
  };
}

function stallWriteError(error) {
  if (error.code === '23503') return createError(400, 'The selected food court does not exist.');
  if (error.code === '23505' && error.constraint === 'Vendor_stallName_unique') {
    return createError(409, 'A stall with that name already exists.');
  }
  return error;
}

async function createStall(input) {
  const stall = validateStallDetails(input);
  stall.capacityPerSlot ??= 5;
  try {
    return await Admin.createStall(stall);
  } catch (error) {
    throw stallWriteError(error);
  }
}

async function updateStall(id, input) {
  const stall = validateStallDetails(input);
  let updated;
  try {
    updated = await Admin.updateStall(id, stall);
  } catch (error) {
    throw stallWriteError(error);
  }
  if (updated.outcome === 'missing') throw createError(404, 'Stall not found.');
  if (updated.outcome === 'inactive') throw createError(409, 'An inactive stall cannot be opened.');
  return updated.stall;
}

function listMetricRecords(metric) {
  if (!['accounts', 'stalls', 'today', 'active'].includes(metric)) {
    throw createError(404, 'Overview metric not found.');
  }
  return Admin.listMetricRecords(metric);
}

async function updateAccounts(changes) {
  if (!Array.isArray(changes) || !changes.length) {
    throw createError(400, 'Choose at least one account change.');
  }
  const seen = new Set();
  for (const change of changes) {
    const { id, role, isActive } = change ?? {};
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || seen.has(id)) {
      throw createError(400, 'Each account must have a unique valid ID.');
    }
    if (role !== undefined && !['customer', 'staff', 'vendor', 'admin'].includes(role)) {
      throw createError(400, 'Role must be customer, staff, vendor, or admin.');
    }
    if ((isActive !== undefined && typeof isActive !== 'boolean') || (role === undefined && isActive === undefined)) {
      throw createError(400, 'Provide a role or a valid active status for each account.');
    }
    seen.add(id);
  }
  const saved = await Admin.updateAccounts([...changes].sort((a, b) => a.id - b.id));
  if (!saved) throw createError(409, 'An account no longer exists. No changes were saved.');
  return { updated: changes.length };
}

async function updateStallStatus(id, isActive) {
  if (typeof isActive !== 'boolean') {
    throw createError(400, 'Stall activation status must be true or false.');
  }
  const stall = await Admin.updateStallStatus(id, isActive);
  if (!stall) throw createError(404, 'Stall not found.');
  return stall;
}

async function deleteStall(id) {
  const outcome = await Admin.deleteStall(id);
  if (outcome === 'missing') throw createError(404, 'Stall not found.');
  if (outcome === 'active') throw createError(409, 'Deactivate the stall before deleting it.');
  if (outcome === 'assigned') throw createError(409, 'This stall is assigned to a vendor. Keep it inactive to preserve the assignment.');
  if (outcome === 'in-use') throw createError(409, 'This stall has linked records. Keep it inactive to preserve them.');
}

module.exports = { deleteStall, updateStallStatus, createStall, updateAccounts, listMetricRecords, getMetrics, assignStall, updateStall };
