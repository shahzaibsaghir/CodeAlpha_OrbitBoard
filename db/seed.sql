-- OrbitBoard Sample Seed Data (seed.sql)
-- Idempotent seed script for PostgreSQL deployments

INSERT INTO workspaces (id, name, slug)
VALUES ('ws_orbital', 'Helios Labs', 'helios-labs')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, name, email, role, title, avatar_url)
VALUES
  ('usr_maya', 'Maya Chen', 'maya@helioslabs.io', 'owner', 'Staff Product Lead', '/src/assets/images/avatar_maya_1797859199691.jpg'),
  ('usr_devon', 'Devon Brooks', 'devon@helioslabs.io', 'admin', 'Principal Systems Engineer', '/src/assets/images/avatar_devon_1797859197853.jpg'),
  ('usr_priya', 'Priya Patel', 'priya@helioslabs.io', 'member', 'Design Director', '/src/assets/images/avatar_priya_1797859197948.jpg'),
  ('usr_tomas', 'Tomas Lindqvist', 'tomas@helioslabs.io', 'member', 'Infrastructure Engineer', '/src/assets/images/avatar_tomas_1797859198025.jpg')
ON CONFLICT (id) DO NOTHING;

INSERT INTO projects (id, workspace_id, key, name, description, lead_id)
VALUES
  ('prj_orbit', 'ws_orbital', 'ORB', 'OrbitBoard Platform', 'Next-generation spatial Kanban surface, real-time collaboration engine, and War Room overview.', 'usr_maya'),
  ('prj_relay', 'ws_orbital', 'RLY', 'Edge Relay Core', 'Low-latency WebSocket fan-out cluster, regional presence sync, and automated failover.', 'usr_tomas')
ON CONFLICT (id) DO NOTHING;

INSERT INTO project_members (id, project_id, user_id, role)
VALUES
  ('pm_1', 'prj_orbit', 'usr_maya', 'owner'),
  ('pm_2', 'prj_orbit', 'usr_devon', 'admin'),
  ('pm_3', 'prj_orbit', 'usr_priya', 'editor'),
  ('pm_4', 'prj_orbit', 'usr_tomas', 'editor'),
  ('pm_5', 'prj_relay', 'usr_tomas', 'owner'),
  ('pm_6', 'prj_relay', 'usr_devon', 'admin'),
  ('pm_7', 'prj_relay', 'usr_maya', 'viewer')
ON CONFLICT (id) DO NOTHING;

INSERT INTO columns (id, project_id, title, position, wip_limit, category)
VALUES
  ('col_orb_backlog', 'prj_orbit', 'Backlog', 0, NULL, 'backlog'),
  ('col_orb_todo', 'prj_orbit', 'Ready', 1, 6, 'todo'),
  ('col_orb_progress', 'prj_orbit', 'In Progress', 2, 4, 'in_progress'),
  ('col_orb_review', 'prj_orbit', 'In Review', 3, 3, 'review'),
  ('col_orb_done', 'prj_orbit', 'Shipped', 4, NULL, 'done'),
  ('col_rly_todo', 'prj_relay', 'Queued', 0, NULL, 'todo'),
  ('col_rly_progress', 'prj_relay', 'Building', 1, 3, 'in_progress'),
  ('col_rly_review', 'prj_relay', 'Verification', 2, 3, 'review'),
  ('col_rly_done', 'prj_relay', 'Deployed', 3, NULL, 'done')
ON CONFLICT (id) DO NOTHING;
