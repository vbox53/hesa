-- Enable realtime on all social tables
ALTER TABLE friend_requests REPLICA IDENTITY FULL;
ALTER TABLE friends          REPLICA IDENTITY FULL;
ALTER TABLE private_messages REPLICA IDENTITY FULL;

-- Add to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE friend_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE friends;
ALTER PUBLICATION supabase_realtime ADD TABLE private_messages;