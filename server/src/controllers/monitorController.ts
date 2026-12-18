import type { Request, RequestHandler } from 'express';
import { matchedData } from 'express-validator';
import * as monitorService from '../services/monitorService';
import { ApiError } from '../utils/ApiError';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new ApiError(401, 'Missing authenticated user');
  }
  return req.user.id;
}

function getMonitorId(req: Request): string {
  return matchedData<{ id: string }>(req, { locations: ['params'] }).id;
}

export const list: RequestHandler = async (req, res) => {
  const monitors = await monitorService.listMonitors(getUserId(req));
  res.json({ success: true, data: { monitors } });
};

export const getById: RequestHandler = async (req, res) => {
  const monitor = await monitorService.getMonitorById(getUserId(req), getMonitorId(req));
  res.json({ success: true, data: { monitor } });
};

export const create: RequestHandler = async (req, res) => {
  const input = matchedData<monitorService.MonitorInput>(req, { locations: ['body'] });
  const monitor = await monitorService.createMonitor(getUserId(req), input);
  res.status(201).json({ success: true, data: { monitor } });
};

export const update: RequestHandler = async (req, res) => {
  const input = matchedData<Partial<monitorService.MonitorInput>>(req, { locations: ['body'] });
  const monitor = await monitorService.updateMonitor(getUserId(req), getMonitorId(req), input);
  res.json({ success: true, data: { monitor } });
};

export const remove: RequestHandler = async (req, res) => {
  const deletedId = await monitorService.deleteMonitor(getUserId(req), getMonitorId(req));
  res.json({ success: true, data: { deletedId } });
};

export const getChecks: RequestHandler = async (req, res) => {
  const pagination = matchedData<monitorService.PaginationInput>(req, { locations: ['query'] });
  const data = await monitorService.getMonitorChecks(getUserId(req), getMonitorId(req), pagination);
  res.json({ success: true, data });
};

export const checkNow: RequestHandler = async (req, res) => {
  const data = await monitorService.checkNow(getUserId(req), getMonitorId(req));
  res.status(201).json({ success: true, data });
};
