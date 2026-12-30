alter table profiles add column if not exists role text not null default 'student';

alter table profiles drop constraint if exists profiles_role_chk;
alter table profiles add constraint profiles_role_chk check (role in ('student', 'owner', 'admin'));
