-- Floor-plan positions change from pixels to fractions (0-1) of the plan's
-- side, so a layout looks the same on any screen size.
-- Run once in the Supabase SQL editor, right after the matching app version
-- is deployed. Safe to run twice: rows already converted are left alone.

-- Old positions were measured on a 384px plan (the plan's widest size).
-- least(..., 1) pulls anything that was past the edge back onto the plan;
-- the app also keeps every card fully inside when it loads the plan.
update locations
set canvas_x = least(canvas_x / 384, 1),
    canvas_y = least(canvas_y / 384, 1)
where canvas_x > 1 or canvas_y > 1;

-- From now on, only fractions are allowed (same rule as schema.sql). Dropping
-- first lets the script run again without a "constraint already exists" error.
alter table locations
  drop constraint if exists locations_canvas_x_check,
  drop constraint if exists locations_canvas_y_check,
  add constraint locations_canvas_x_check check (canvas_x between 0 and 1),
  add constraint locations_canvas_y_check check (canvas_y between 0 and 1);
