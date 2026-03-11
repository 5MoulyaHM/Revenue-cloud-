public with sharing class CommunityUserCreator {

    @InvocableMethod
    public static void createUser(List<Request> requests){

        Profile p = [SELECT Id FROM Profile WHERE Name = 'Customer Community User' LIMIT 1];

        List<User> usersToInsert = new List<User>();

        for(Request req : requests){

            User u = new User();

            u.Username = req.email;
            u.Email = req.email;
            u.LastName = req.lastName;
            u.Alias = req.lastName.substring(0,4);
            u.CommunityNickname = req.lastName + Math.random();
            u.ProfileId = p.Id;
            u.ContactId = req.contactId;

            u.TimeZoneSidKey = 'Asia/Kolkata';
            u.LocaleSidKey = 'en_US';
            u.EmailEncodingKey = 'UTF-8';
            u.LanguageLocaleKey = 'en_US';

            usersToInsert.add(u);
        }

        insert usersToInsert;
    }

    public class Request{

        @InvocableVariable
        public String email;

        @InvocableVariable
        public String lastName;

        @InvocableVariable
        public Id contactId;
    }
}  