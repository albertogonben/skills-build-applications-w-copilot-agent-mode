import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.isValidObjectId(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Invalid activity', 400);
  const { userId, teamId, type, minutes } = input as Record<string, unknown>;
  if (userId === undefined || teamId === undefined || type === undefined || minutes === undefined) {
    throw httpError('userId, teamId, type, and positive minutes are required', 400);
  }
  if (!isObjectId(userId) || !isObjectId(teamId)) throw httpError('Valid userId and teamId are required', 400);
  if (typeof type !== 'string' || type.trim() === '' || typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError('Type and positive minutes are required', 400);
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw httpError('User or team not found', 404);

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Invalid team', 400);
  const { name, mascot, members = [] } = input as Record<string, unknown>;
  if (typeof name !== 'string' || name.trim() === '') throw httpError('Team name is required', 400);
  if (typeof mascot !== 'string' || mascot.trim() === '') throw httpError('Team mascot is required', 400);
  if (!Array.isArray(members) || members.some((member) => !isObjectId(member))) {
    throw httpError('Members must be valid user IDs', 400);
  }

  const existingUsers = await User.find({ _id: { $in: members } }).select('_id').lean();
  if (existingUsers.length !== members.length) throw httpError('One or more team members were not found', 404);

  const team = await Team.create({ name: name.trim(), mascot: mascot.trim(), members });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    { $sort: { totalPoints: -1, _id: 1 } },
  ]);

  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals.map((entry, index) => ({
    teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
    totalPoints: entry.totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.toLowerCase().trim() });
  if (!user) throw httpError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const recentType = recentActivity?.type?.toLowerCase();
  const focus = recentType === 'run' ? 'endurance'
    : recentType === 'strength' ? 'strength'
      : user.fitnessGoal;

  const workouts = await Workout.find({ focus }).lean();
  if (workouts.length === 0) {
    const fallback = await Workout.find().limit(1).lean();
    return fallback.map((workout) => ({
      ...workout,
      reason: `Based on ${recentType ? `recent ${recentType} activity` : `${user.fitnessGoal} goal`}`,
    }));
  }

  return workouts.map((workout) => ({
    ...workout,
    reason: recentType
      ? `Matches recent ${recentType} activity and supports ${focus}`
      : `Matches your ${user.fitnessGoal} fitness goal`,
  }));
}

export { User };
