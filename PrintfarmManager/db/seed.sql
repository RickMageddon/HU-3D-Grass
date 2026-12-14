-- Demo data for the test setup: one robot arm, two printers and a few tasks.
-- Runs once, after schema.sql, when the database volume is created.

INSERT INTO printer (name, model, status, location)
VALUES
    ('Printer 1', 'Formlabs Form 3', 'printing', 'Lab A'),
    ('Printer 2', 'Formlabs Form 3', 'idle', 'Lab A');

INSERT INTO robot_arm
    (name, brand, model, serialNumber, firmwareVersion, ipAddress, location,
     connectionStatus, operationalStatus, lastSeenAt, createdAt, updatedAt)
VALUES
    ('Arm Alpha', 'FANUC', 'LR Mate 200iD', 'FANUC-200ID-0001', '9.40', '192.168.1.50', 'Lab A',
     'connected', 'active', now() AT TIME ZONE 'utc', now() AT TIME ZONE 'utc' - interval '30 days', now() AT TIME ZONE 'utc');

INSERT INTO print_job (printerId, fileName, filePath, fileSize, status, createdAt, updatedAt)
VALUES
    ((SELECT id FROM printer WHERE name = 'Printer 1'), 'prototype_klem.stl', '', '1843200', 'completed',
     now() AT TIME ZONE 'utc' - interval '1 day', now() AT TIME ZONE 'utc' - interval '1 day'),
    ((SELECT id FROM printer WHERE name = 'Printer 2'), 'miniatuur_toren.stl', '', '2621440', 'completed',
     now() AT TIME ZONE 'utc' - interval '3 hours', now() AT TIME ZONE 'utc' - interval '3 hours'),
    ((SELECT id FROM printer WHERE name = 'Printer 2'), 'kalibratie_kubus.stl', '', '524288', 'queued',
     now() AT TIME ZONE 'utc' - interval '2 hours', now() AT TIME ZONE 'utc' - interval '2 hours');

INSERT INTO robot_arm_queue
    (robotArmId, printJobId, printerId, taskType, status, priority, quantity,
     estimatedDuration, startedAt, completedAt, createdAt, updatedAt)
VALUES
    ((SELECT id FROM robot_arm WHERE name = 'Arm Alpha'),
     (SELECT id FROM print_job WHERE fileName = 'prototype_klem.stl'),
     (SELECT id FROM printer WHERE name = 'Printer 1'),
     'pick_and_place', 'completed', 'normal', 1, 240,
     now() AT TIME ZONE 'utc' - interval '1 day', now() AT TIME ZONE 'utc' - interval '1 day' + interval '250 seconds',
     now() AT TIME ZONE 'utc' - interval '1 day', now() AT TIME ZONE 'utc' - interval '1 day' + interval '250 seconds'),
    ((SELECT id FROM robot_arm WHERE name = 'Arm Alpha'),
     (SELECT id FROM print_job WHERE fileName = 'miniatuur_toren.stl'),
     (SELECT id FROM printer WHERE name = 'Printer 2'),
     'pick_and_place', 'active', 'normal', 1, 300,
     now() AT TIME ZONE 'utc' - interval '2 minutes', NULL,
     now() AT TIME ZONE 'utc' - interval '3 hours', now() AT TIME ZONE 'utc' - interval '2 minutes'),
    ((SELECT id FROM robot_arm WHERE name = 'Arm Alpha'),
     NULL,
     (SELECT id FROM printer WHERE name = 'Printer 1'),
     'build_platform_swap', 'queued', 'high', 1, 420,
     NULL, NULL,
     now() AT TIME ZONE 'utc' - interval '90 minutes', now() AT TIME ZONE 'utc' - interval '90 minutes'),
    ((SELECT id FROM robot_arm WHERE name = 'Arm Alpha'),
     (SELECT id FROM print_job WHERE fileName = 'kalibratie_kubus.stl'),
     (SELECT id FROM printer WHERE name = 'Printer 2'),
     'pick_and_place', 'queued', 'normal', 1, 240,
     NULL, NULL,
     now() AT TIME ZONE 'utc' - interval '2 hours', now() AT TIME ZONE 'utc' - interval '2 hours');
